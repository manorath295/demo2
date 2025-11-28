"""
Fashion Product Loader - Kaggle Dataset to Neo4j
Loads the Fashion Product Images Dataset from Kaggle into Neo4j
Dataset: https://www.kaggle.com/datasets/paramaggarwal/fashion-product-images-dataset

INSTRUCTIONS:
1. Download the dataset from Kaggle
2. Extract to: ./database/fashion-dataset/
3. Ensure you have: styles.csv and images/ folder
4. Run: python load_fashion_dataset.py
"""

import json
import asyncio
import pandas as pd
from pathlib import Path
from neo4j import AsyncGraphDatabase
from dotenv import load_dotenv
import os
from tqdm import tqdm

load_dotenv()

# Neo4j Configuration
NEO4J_URI = os.getenv("NEO4J_URI", "bolt://localhost:7687")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "password")

# Dataset paths
DATASET_DIR = Path(__file__).parent / "database" / "fashion-dataset"
STYLES_CSV = DATASET_DIR / "styles.csv"
IMAGES_DIR = DATASET_DIR / "images"


async def create_fashion_product_node(tx, product: dict, image_url: str = None):
    """Create a fashion product node in Neo4j with all metadata including image URL"""
    
    # Normalize fields for better search
    article_type_norm = (product.get('articleType') or '').lower().strip()
    color_norm = (product.get('baseColour') or '').lower().strip()
    gender_norm = (product.get('gender') or '').lower().strip()
    season_norm = (product.get('season') or '').lower().strip()
    usage_norm = (product.get('usage') or '').lower().strip()
    
    query = """
    MERGE (p:FashionProduct {id: $id})
    SET p.gender = $gender,
        p.masterCategory = $masterCategory,
        p.subCategory = $subCategory,
        p.articleType = $articleType,
        p.baseColour = $baseColour,
        p.season = $season,
        p.year = $year,
        p.usage = $usage,
        p.productDisplayName = $productDisplayName,
        p.image_filename = $image_filename,
        p.image_path = $image_path,
        p.image_url = $image_url,
        p.article_type_norm = $article_type_norm,
        p.color_norm = $color_norm,
        p.gender_norm = $gender_norm,
        p.season_norm = $season_norm,
        p.usage_norm = $usage_norm,
        p.category = 'fashion',
        p.source = 'kaggle_fashion_dataset'
    RETURN p
    """
    
    await tx.run(query,
        id=str(product.get('id', '')),
        gender=product.get('gender', ''),
        masterCategory=product.get('masterCategory', ''),
        subCategory=product.get('subCategory', ''),
        articleType=product.get('articleType', ''),
        baseColour=product.get('baseColour', ''),
        season=product.get('season', ''),
        year=product.get('year', 0),
        usage=product.get('usage', ''),
        productDisplayName=product.get('productDisplayName', ''),
        image_filename=f"{product.get('id', '')}.jpg",
        image_path=str(IMAGES_DIR / f"{product.get('id', '')}.jpg"),
        image_url=image_url or '',
        article_type_norm=article_type_norm,
        color_norm=color_norm,
        gender_norm=gender_norm,
        season_norm=season_norm,
        usage_norm=usage_norm
    )


async def load_fashion_dataset(driver, limit: int = None):
    """Load fashion products from CSV"""
    
    print(f"\n📂 Loading Fashion Dataset from {STYLES_CSV}...")
    
    if not STYLES_CSV.exists():
        print(f"❌ Error: {STYLES_CSV} not found!")
        print(f"\n📥 Please download the dataset from:")
        print(f"   https://www.kaggle.com/datasets/paramaggarwal/fashion-product-images-dataset")
        print(f"\n📁 Extract to: {DATASET_DIR}")
        return 0
    
    # Load CSV
    df = pd.read_csv(STYLES_CSV, on_bad_lines='skip')
    df = df.dropna(subset=['id', 'articleType', 'baseColour', 'gender'])
    
    if limit:
        df = df.head(limit)
        print(f"⚠️ Limited to {limit} products for testing")
    
    print(f"✅ Found {len(df)} products in CSV")
    
    # Check which images exist
    df['image_exists'] = df['id'].apply(
        lambda x: (IMAGES_DIR / f"{x}.jpg").exists()
    )
    
    existing_count = df['image_exists'].sum()
    print(f"✅ Found {existing_count} product images")
    
    # Load to Neo4j
    loaded_count = 0
    async with driver.session() as session:
        for _, row in tqdm(df.iterrows(), total=len(df), desc="Loading products"):
            try:
                product = row.to_dict()
                
                # Extract image URL if available (for Myntra-style datasets)
                image_url = None
                if 'link' in product and product['link']:
                    image_url = product['link']
                
                await session.execute_write(create_fashion_product_node, product, image_url)
                loaded_count += 1
            except Exception as e:
                print(f"  ⚠️ Error loading product {row['id']}: {e}")
                continue
    
    print(f"✅ Loaded {loaded_count} fashion products to Neo4j")
    return loaded_count


async def create_indexes(driver):
    """Create indexes for better query performance"""
    
    print("\n🔧 Creating indexes...")
    
    indexes = [
        "CREATE INDEX fashion_product_id IF NOT EXISTS FOR (p:FashionProduct) ON (p.id)",
        "CREATE INDEX fashion_article_type IF NOT EXISTS FOR (p:FashionProduct) ON (p.articleType)",
        "CREATE INDEX fashion_color IF NOT EXISTS FOR (p:FashionProduct) ON (p.baseColour)",
        "CREATE INDEX fashion_gender IF NOT EXISTS FOR (p:FashionProduct) ON (p.gender)",
        "CREATE TEXT INDEX fashion_product_name IF NOT EXISTS FOR (p:FashionProduct) ON (p.productDisplayName)"
    ]
    
    async with driver.session() as session:
        for index_query in indexes:
            try:
                await session.run(index_query)
                print(f"  ✅ Created index")
            except Exception as e:
                if "already exists" in str(e).lower():
                    print(f"  ℹ️ Index already exists")
                else:
                    print(f"  ⚠️ Error: {e}")


async def main():
    """Main execution"""
    
    print("🚀 Fashion Dataset Loader for Neo4j")
    print("=" * 60)
    
    # Check dataset directory
    if not DATASET_DIR.exists():
        print(f"\n📁 Creating dataset directory: {DATASET_DIR}")
        DATASET_DIR.mkdir(parents=True, exist_ok=True)
        print(f"\n📥 Please download the Fashion Product Images Dataset:")
        print(f"   https://www.kaggle.com/datasets/paramaggarwal/fashion-product-images-dataset")
        print(f"\n📁 Extract the contents to: {DATASET_DIR}")
        print(f"   You should have:")
        print(f"   - {STYLES_CSV}")
        print(f"   - {IMAGES_DIR}/")
        return
    
    # Connect to Neo4j
    driver = AsyncGraphDatabase.driver(
        NEO4J_URI,
        auth=(NEO4J_USER, NEO4J_PASSWORD)
    )
    
    try:
        # Create indexes first
        await create_indexes(driver)
        
        # Load dataset (use limit for testing, None for full dataset)
        # Change limit=2000 to limit=None to load all products
        total_loaded = await load_fashion_dataset(driver, limit=2000)
        
        print("=" * 60)
        print(f"🎉 Successfully loaded {total_loaded} fashion products!")
        print(f"\n💡 Next steps:")
        print(f"   1. Run: python generate_embeddings.py")
        print(f"   2. This will create semantic search embeddings")
        
    finally:
        await driver.close()


if __name__ == "__main__":
    asyncio.run(main())
