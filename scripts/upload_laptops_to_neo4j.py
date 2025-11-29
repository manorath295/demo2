"""
Upload laptop products to Neo4j database
This script uploads laptops with embeddings to Neo4j for BM25 and vector search
"""

import json
import sys
import os
from pathlib import Path
from neo4j import GraphDatabase

# Neo4j connection details from environment variables
NEO4J_URI = os.environ.get('NEO4J_URI', 'neo4j+s://e2bcb88b.databases.neo4j.io')
NEO4J_USER = os.environ.get('NEO4J_USER', 'neo4j')
NEO4J_PASSWORD = os.environ.get('NEO4J_PASSWORD', 'iYQFoA7MjX2IEYYnTpVGBcTQ4mcpUax3LmCf_wZaxZs')

print(f"📡 Neo4j Connection:")
print(f"  URI: {NEO4J_URI}")
print(f"  User: {NEO4J_USER}")
print(f"  Password: {'*' * len(NEO4J_PASSWORD) if NEO4J_PASSWORD else '(empty - will fail!)'}\n")

def upload_laptops_to_neo4j():
    """Upload laptops with embeddings to Neo4j"""
    
    # Load laptops with embeddings
    print("📂 Loading laptops with embeddings...")
    try:
        with open('database/laptops_with_embeddings.json', 'r', encoding='utf-8') as f:
            laptops = json.load(f)
        print(f"✅ Loaded {len(laptops)} laptops")
    except FileNotFoundError:
        print("❌ Error: laptops_with_embeddings.json not found!")
        print("Please run generate_laptop_embeddings.py first")
        sys.exit(1)
    
    # Connect to Neo4j
    print(f"\n🔌 Connecting to Neo4j at {NEO4J_URI}...")
    try:
        driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
        driver.verify_connectivity()
        print("✅ Connected to Neo4j successfully!")
    except Exception as e:
        print(f"❌ Failed to connect to Neo4j: {e}")
        print("\nPlease ensure:")
        print("  1. Neo4j is running")
        print("  2. URI is correct (default: bolt://localhost:7687)")
        print("  3. Username and password are correct")
        sys.exit(1)
    
    # Create constraint for unique URLs
    print("\n🔧 Creating constraints...")
    with driver.session() as session:
        try:
            session.run("CREATE CONSTRAINT laptop_url_unique IF NOT EXISTS FOR (p:LaptopProduct) REQUIRE p.url IS UNIQUE")
            print("✅ Created unique constraint on url")
        except Exception as e:
            print(f"⚠️  Constraint may already exist: {e}")
    
    # Upload laptops
    print(f"\n📤 Uploading {len(laptops)} laptops to Neo4j...")
    
    upload_query = """
    MERGE (p:LaptopProduct {url: $url})
    SET p.id = $id,
        p.name = $name,
        p.price = $price,
        p.rating = $rating,
        p.reviews_count = $reviews_count,
        p.image_url = $image_url,
        p.description = $description,
        p.brand = $brand,
        p.category = 'laptop',
        p.color = $color,
        p.laptop_type = $laptop_type,
        p.processor_brand = $processor_brand,
        p.processor_model = $processor_model,
        p.ram_gb = $ram_gb,
        p.ram_type = $ram_type,
        p.gpu_brand = $gpu_brand,
        p.gpu_model = $gpu_model,
        p.has_dedicated_gpu = $has_dedicated_gpu,
        p.storage_gb = $storage_gb,
        p.storage_type = $storage_type,
        p.screen_size = $screen_size,
        p.display_type = $display_type,
        p.touchscreen = $touchscreen,
        p.weight_kg = $weight_kg,
        p.battery_whr = $battery_whr,
        p.os = $os,
        p.good_for_gaming = $good_for_gaming,
        p.good_for_video_editing = $good_for_video_editing,
        p.good_for_programming = $good_for_programming,
        p.good_for_students = $good_for_students,
        p.good_for_business = $good_for_business,
        p.embedding = $embedding
    RETURN p.id as id
    """
    
    with driver.session() as session:
        for idx, laptop in enumerate(laptops, start=1):
            try:
                # Prepare parameters
                params = {
                    'id': laptop['id'],
                    'url': laptop['url'],
                    'name': laptop['name'],
                    'price': laptop['price'],
                    'rating': laptop.get('rating'),
                    'reviews_count': laptop.get('reviews_count'),
                    'image_url': laptop.get('image_url'),
                    'description': laptop.get('description', ''),
                    'brand': laptop.get('brand', ''),
                    'color': laptop.get('color'),
                    'laptop_type': laptop.get('laptop_type', ''),
                    'processor_brand': laptop.get('processor_brand', ''),
                    'processor_model': laptop.get('processor_model', ''),
                    'ram_gb': laptop.get('ram_gb'),
                    'ram_type': laptop.get('ram_type'),
                    'gpu_brand': laptop.get('gpu_brand'),
                    'gpu_model': laptop.get('gpu_model'),
                    'has_dedicated_gpu': laptop.get('has_dedicated_gpu', False),
                    'storage_gb': laptop.get('storage_gb'),
                    'storage_type': laptop.get('storage_type'),
                    'screen_size': laptop.get('screen_size'),
                    'display_type': laptop.get('display_type'),
                    'touchscreen': laptop.get('touchscreen', False),
                    'weight_kg': laptop.get('weight_kg'),
                    'battery_whr': laptop.get('battery_whr'),
                    'os': laptop.get('os'),
                    'good_for_gaming': laptop.get('good_for_gaming', False),
                    'good_for_video_editing': laptop.get('good_for_video_editing', False),
                    'good_for_programming': laptop.get('good_for_programming', False),
                    'good_for_students': laptop.get('good_for_students', False),
                    'good_for_business': laptop.get('good_for_business', False),
                    'embedding': laptop['embedding']
                }
                
                session.run(upload_query, params)
                
                # Progress indicator
                if idx % 50 == 0:
                    print(f"  Uploaded {idx}/{len(laptops)} laptops...")
                    
            except Exception as e:
                print(f"❌ Error uploading laptop {idx}: {e}")
                continue
    
    print(f"✅ Uploaded all {len(laptops)} laptops!")
    
    # Create BM25 full-text index
    print("\n🔍 Creating BM25 full-text search index...")
    with driver.session() as session:
        try:
            # Drop existing index if it exists
            session.run("DROP INDEX laptop_bm25_index IF EXISTS")
            
            # Create new index
            session.run("""
                CREATE FULLTEXT INDEX laptop_bm25_index IF NOT EXISTS
                FOR (p:LaptopProduct)
                ON EACH [p.name, p.description, p.brand, p.processor_model, p.laptop_type]
            """)
            print("✅ Created BM25 index: laptop_bm25_index")
        except Exception as e:
            print(f"⚠️  Index creation: {e}")
    
    # Verify upload
    print("\n✅ Verifying upload...")
    with driver.session() as session:
        result = session.run("MATCH (p:LaptopProduct) RETURN count(p) as count")
        count = result.single()['count']
        print(f"  Total laptops in Neo4j: {count}")
        
        # Sample laptop
        result = session.run("MATCH (p:LaptopProduct) RETURN p.name, p.brand, p.price LIMIT 1")
        sample = result.single()
        print(f"  Sample: {sample['p.name']} - {sample['p.brand']} - ₹{sample['p.price']}")
    
    driver.close()
    print("\n✅ Done! Laptops uploaded successfully to Neo4j.")
    print("\n📋 Next steps:")
    print("  1. Test BM25 search in Neo4j Browser")
    print("  2. Test vector search")
    print("  3. Update TypeScript search tools")

if __name__ == "__main__":
    upload_laptops_to_neo4j()
