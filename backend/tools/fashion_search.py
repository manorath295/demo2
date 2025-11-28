"""
Fashion Product Search Tools for LangGraph Agent
Provides semantic search, product details, and similar product finding
"""

from sentence_transformers import SentenceTransformer
from neo4j import AsyncGraphDatabase
from langchain.tools import tool
from dotenv import load_dotenv
import os

load_dotenv()

# Initialize Sentence Transformer model
print("🔧 Loading Sentence Transformer model...")
model = SentenceTransformer('all-mpnet-base-v2')
print("✅ Model loaded (768 dimensions)")

# Initialize Neo4j connection
driver = AsyncGraphDatabase.driver(
    os.getenv("NEO4J_URI", "bolt://localhost:7687"),
    auth=(
        os.getenv("NEO4J_USER", "neo4j"),
        os.getenv("NEO4J_PASSWORD", "password")
    )
)


@tool
async def search_fashion_products(
    query: str,
    limit: int = 5,
    gender: str = None,
    color: str = None,
    article_type: str = None
) -> dict:
    """
    Search fashion products using semantic vector search.
    
    Args:
        query: User's natural language query (e.g., "red tshirt for men")
        limit: Number of results to return (default: 5)
        gender: Optional filter (Men/Women/Boys/Girls)
        color: Optional filter (Red/Blue/Green/etc)
        article_type: Optional filter (Tshirts/Jeans/Dresses/etc)
    
    Returns:
        Dictionary with products, images, and similarity scores
    
    Example:
        >>> result = await search_fashion_products("red tshirt", gender="Men")
        >>> print(result['products'][0]['name'])
        "Puma Men Red Graphic Print T-shirt"
    """
    
    # Step 1: Generate query embedding
    query_embedding = model.encode(query).tolist()
    
    # Step 2: Build Cypher query with vector search
    cypher_query = """
    CALL db.index.vector.queryNodes(
        'fashion_product_embeddings',
        $limit,
        $embedding
    )
    YIELD node, score
    """
    
    # Add filters if provided
    filters = []
    if gender:
        filters.append("node.gender = $gender")
    if color:
        filters.append("node.baseColour = $color")
    if article_type:
        filters.append("node.articleType = $article_type")
    
    if filters:
        cypher_query += "WHERE " + " AND ".join(filters) + "\n"
    
    # Add return statement
    cypher_query += """
    RETURN 
        node.id as id,
        node.productDisplayName as name,
        node.articleType as type,
        node.baseColour as color,
        node.gender as gender,
        node.season as season,
        node.usage as usage,
        node.image_url as image_url,
        node.masterCategory as master_category,
        node.subCategory as sub_category,
        score
    ORDER BY score DESC
    """
    
    # Step 3: Execute query in Neo4j
    async with driver.session() as session:
        result = await session.run(
            cypher_query,
            embedding=query_embedding,
            limit=limit,
            gender=gender,
            color=color,
            article_type=article_type
        )
        products = await result.data()
    
    # Step 4: Return results with images
    return {
        "products": products,
        "count": len(products),
        "show_images": True,
        "query": query
    }


@tool
async def get_product_details(product_id: str) -> dict:
    """
    Get detailed information about a specific fashion product.
    
    Args:
        product_id: The product ID (e.g., "15970")
    
    Returns:
        Dictionary with complete product information
    
    Example:
        >>> details = await get_product_details("15970")
        >>> print(details['productDisplayName'])
        "Puma Men Red Graphic Print T-shirt"
    """
    
    cypher_query = """
    MATCH (p:FashionProduct {id: $id})
    RETURN 
        p.id as id,
        p.productDisplayName as productDisplayName,
        p.articleType as articleType,
        p.baseColour as baseColour,
        p.gender as gender,
        p.masterCategory as masterCategory,
        p.subCategory as subCategory,
        p.season as season,
        p.usage as usage,
        p.year as year,
        p.image_url as image_url
    """
    
    async with driver.session() as session:
        result = await session.run(cypher_query, id=product_id)
        record = await result.single()
    
    if record:
        return dict(record)
    
    return {"error": f"Product {product_id} not found"}


@tool
async def find_similar_products(product_id: str, limit: int = 5) -> dict:
    """
    Find products similar to a given product using vector similarity.
    
    Args:
        product_id: The product ID to find similar items for
        limit: Number of similar products to return (default: 5)
    
    Returns:
        Dictionary with similar products and images
    
    Example:
        >>> similar = await find_similar_products("15970", limit=5)
        >>> print(f"Found {similar['count']} similar products")
    """
    
    # Step 1: Get the product's embedding
    cypher_get_embedding = """
    MATCH (p:FashionProduct {id: $id})
    RETURN p.embedding as embedding, p.productDisplayName as name
    """
    
    async with driver.session() as session:
        result = await session.run(cypher_get_embedding, id=product_id)
        record = await result.single()
    
    if not record:
        return {
            "products": [],
            "count": 0,
            "error": f"Product {product_id} not found"
        }
    
    embedding = record['embedding']
    original_name = record['name']
    
    # Step 2: Find similar products using the embedding
    cypher_search = """
    CALL db.index.vector.queryNodes(
        'fashion_product_embeddings',
        $limit + 1,
        $embedding
    )
    YIELD node, score
    WHERE node.id <> $id
    RETURN 
        node.id as id,
        node.productDisplayName as name,
        node.articleType as type,
        node.baseColour as color,
        node.gender as gender,
        node.season as season,
        node.usage as usage,
        node.image_url as image_url,
        score
    ORDER BY score DESC
    LIMIT $limit
    """
    
    async with driver.session() as session:
        result = await session.run(
            cypher_search,
            embedding=embedding,
            limit=limit,
            id=product_id
        )
        products = await result.data()
    
    return {
        "products": products,
        "count": len(products),
        "show_images": True,
        "original_product": original_name
    }


# Cleanup function
async def close_connections():
    """Close Neo4j driver connection"""
    await driver.close()
