"""
Generate Product Embeddings using Sentence Transformers
Works with both regular Product nodes and FashionProduct nodes
Stores embeddings in Neo4j for vector semantic search
"""

import asyncio
from sentence_transformers import SentenceTransformer
from neo4j import AsyncGraphDatabase
from dotenv import load_dotenv
import os
from tqdm import tqdm

load_dotenv()

# Neo4j connection
NEO4J_URI = os.getenv("NEO4J_URI", "bolt://localhost:7687")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD")

driver = AsyncGraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))

# Load Sentence Transformer model
print("🔧 Loading Sentence Transformer model (all-mpnet-base-v2)...")
model = SentenceTransformer('all-mpnet-base-v2')
print("✅ Model loaded (768 dimensions)")


def get_price_category(price: float) -> str:
    """Categorize price for embedding context"""
    if price < 500:
        return "budget affordable"
    elif price < 1500:
        return "mid-range"
    elif price < 3000:
        return "premium"
    else:
        return "luxury high-end"


def get_rating_category(rating: float) -> str:
    """Categorize rating for embedding context"""
    if rating >= 4.5:
        return "highly rated excellent"
    elif rating >= 4.0:
        return "good quality"
    elif rating >= 3.5:
        return "average"
    else:
        return "low rated"


async def get_all_products(node_type: str = "Product"):
    """Fetch all products from Neo4j"""
    
    query = f"MATCH (p:{node_type}) RETURN p LIMIT 20000"
    
    products = []
    async with driver.session() as session:
        result = await session.run(query)
        async for record in result:
            product_node = record['p']
            product = dict(product_node)
            products.append(product)
    
    return products


async def update_product_embedding(node_type: str, identifier_key: str, identifier_value: str, embedding: list):
    """Store embedding in Product node"""
    
    query = f"""
    MATCH (p:{node_type} {{{identifier_key}: $identifier}})
    SET p.embedding = $embedding
    RETURN p
    """
    
    async with driver.session() as session:
        await session.run(query, identifier=identifier_value, embedding=embedding)


async def generate_embeddings_for_node_type(node_type: str, identifier_key: str, text_fields: list):
    """Generate and store embeddings for a specific node type"""
    
    print(f"\n📦 Fetching {node_type} nodes from Neo4j...")
    products = await get_all_products(node_type)
    print(f"✅ Found {len(products)} {node_type} nodes")
    
    if len(products) == 0:
        print(f"⚠️ No {node_type} nodes found. Skipping...")
        return 0
    
    print(f"\n🔄 Generating embeddings for {node_type}...")
    
    processed_count = 0
    
    for i, product in enumerate(tqdm(products, desc=f"Processing {node_type}")):
        try:
            # Create searchable text from specified fields
            text_parts = []
            for field in text_fields:
                value = product.get(field, '')
                if value:
                    text_parts.append(str(value))
            
            # Add price and rating context for FashionProduct
            if node_type == "FashionProduct":
                price = product.get('price')
                rating = product.get('rating')
                
                if price:
                    price_cat = get_price_category(float(price))
                    text_parts.append(price_cat)
                
                if rating:
                    rating_cat = get_rating_category(float(rating))
                    text_parts.append(rating_cat)
            
            text = ' '.join(text_parts).strip()
            
            if not text:
                print(f"  ⚠️ Skipping {node_type} {i+1}: No text content")
                continue
            
            # Generate embedding
            embedding = model.encode(text).tolist()
            
            # Get identifier
            identifier_value = product.get(identifier_key)
            if not identifier_value:
                print(f"  ⚠️ Skipping {node_type} {i+1}: No {identifier_key}")
                continue
            
            # Store in Neo4j
            await update_product_embedding(node_type, identifier_key, identifier_value, embedding)
            processed_count += 1
            
        except Exception as e:
            print(f"  ❌ Error processing {node_type} {i+1}: {e}")
    
    print(f"✅ Processed {processed_count} {node_type} nodes")
    return processed_count


async def generate_all_embeddings():
    """Generate embeddings for all product types"""
    
    total_processed = 0
    
    # Configuration for different node types
    node_configs = [
        {
            "node_type": "Product",
            "identifier_key": "url",
            "text_fields": [
                "name", "description", "category", "brand", 
                "color", "fabric", "product_type", "gender",
                "product_name", "material", "pattern", "occasion"
            ]
        },
        {
            "node_type": "FashionProduct",
            "identifier_key": "id",
            "text_fields": [
                "productDisplayName", "articleType", "baseColour", 
                "gender", "masterCategory", "subCategory", 
                "season", "usage"
            ]
        }
    ]
    
    for config in node_configs:
        count = await generate_embeddings_for_node_type(
            config["node_type"],
            config["identifier_key"],
            config["text_fields"]
        )
        total_processed += count
    
    return total_processed


async def create_vector_indexes():
    """Create vector indexes in Neo4j for both node types"""
    
    print("\n🔧 Creating vector indexes...")
    
    indexes = [
        {
            "name": "product_embeddings",
            "node_type": "Product",
            "property": "embedding"
        },
        {
            "name": "fashion_product_embeddings",
            "node_type": "FashionProduct",
            "property": "embedding"
        }
    ]
    
    for index_config in indexes:
        # Drop old index if exists
        drop_query = f"DROP INDEX {index_config['name']} IF EXISTS"
        try:
            async with driver.session() as session:
                await session.run(drop_query)
            print(f"🗑️ Dropped old index: {index_config['name']}")
        except Exception as e:
            pass
        
        # Create new index
        create_query = f"""
        CREATE VECTOR INDEX {index_config['name']} IF NOT EXISTS
        FOR (p:{index_config['node_type']})
        ON p.{index_config['property']}
        OPTIONS {{indexConfig: {{
          `vector.dimensions`: 768,
          `vector.similarity_function`: 'cosine'
        }}}}
        """
        
        try:
            async with driver.session() as session:
                await session.run(create_query)
            print(f"✅ Created vector index: {index_config['name']} (768 dimensions)")
        except Exception as e:
            if "already exists" in str(e).lower():
                print(f"✅ Vector index already exists: {index_config['name']}")
            else:
                print(f"❌ Error creating index {index_config['name']}: {e}")


async def test_vector_search():
    """Test vector search on both node types"""
    
    print("\n🧪 Testing vector search...")
    
    test_queries = [
        ("red dress for women", "FashionProduct"),
        ("casual shirt", "Product"),
        ("blue jeans", "FashionProduct")
    ]
    
    for query_text, node_type in test_queries:
        print(f"\n🔍 Query: '{query_text}' (searching {node_type})")
        
        # Generate query embedding
        query_embedding = model.encode(query_text).tolist()
        
        # Determine index name
        index_name = "fashion_product_embeddings" if node_type == "FashionProduct" else "product_embeddings"
        
        # Vector search
        cypher = f"""
        CALL db.index.vector.queryNodes('{index_name}', 5, $embedding)
        YIELD node, score
        RETURN node, score
        ORDER BY score DESC
        """
        
        try:
            async with driver.session() as session:
                result = await session.run(cypher, embedding=query_embedding)
                records = await result.data()
            
            if records:
                print("Results:")
                for i, record in enumerate(records, 1):
                    node = record['node']
                    score = record['score']
                    
                    # Get display name based on node type
                    if node_type == "FashionProduct":
                        name = node.get('productDisplayName', 'Unknown')
                        details = f"{node.get('articleType', '')} - {node.get('baseColour', '')}"
                    else:
                        name = node.get('name', 'Unknown')
                        details = f"₹{node.get('price', 0)}"
                    
                    print(f"  {i}. {name} ({details}) - score: {score:.3f}")
            else:
                print("  No results found")
        except Exception as e:
            print(f"  ❌ Error: {e}")


async def main():
    """Main execution"""
    
    print("🚀 Product Embedding Generator")
    print("=" * 60)
    
    # Step 1: Generate embeddings
    print("\n📊 Step 1: Generating embeddings...")
    total_processed = await generate_all_embeddings()
    
    print(f"\n✅ Total embeddings generated: {total_processed}")
    
    # Step 2: Create vector indexes
    print("\n📊 Step 2: Creating vector indexes...")
    await create_vector_indexes()
    
    # Step 3: Test vector search
    print("\n📊 Step 3: Testing vector search...")
    await test_vector_search()
    
    print("\n" + "=" * 60)
    print("🎉 Embedding generation complete!")
    print("\n💡 Your products now support semantic search!")
    
    await driver.close()


if __name__ == "__main__":
    import sys
    
    if len(sys.argv) > 1:
        command = sys.argv[1]
        
        if command == "generate":
            asyncio.run(generate_all_embeddings())
            asyncio.run(driver.close())
        elif command == "index":
            asyncio.run(create_vector_indexes())
            asyncio.run(driver.close())
        elif command == "test":
            asyncio.run(test_vector_search())
            asyncio.run(driver.close())
        else:
            print("Usage: python generate_embeddings.py [generate|index|test]")
    else:
        # Run all steps
        asyncio.run(main())
