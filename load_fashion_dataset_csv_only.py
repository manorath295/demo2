"""
Fashion Product Loader - CSV Only (No Images)
Downloads only the CSV file and uses Myntra CDN URLs for images
Size: ~10 MB (instead of 25 GB)

BENEFITS:
- No 25 GB download needed
- Images load from Myntra CDN
- Faster loading
- Less storage required
"""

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


def generate_image_url(product_id: str) -> str:
    """
    Generate Myntra CDN image URL from product ID
    Multiple fallback URLs for better reliability
    """
    urls = [
        f"https://assets.myntassets.com/assets/images/productimage/2020/1/1/{product_id}.jpg",
        f"https://assets.myntassets.com/h_720,q_90,w_540/v1/assets/images/productimage/2020/1/1/{product_id}.jpg",
        f"https://assets.myntassets.com/f_webp,dpr_1.5,q_60,w_210,c_limit,fl_progressive/assets/images/{product_id}/1.jpg"
    ]
    return urls[0]  # Return primary URL


async def create_fashion_product_node(tx, product: dict):
    """Create a fashion product node in Neo4j with CDN image URL"""
    
    # Use provided image URL or fallback to generator
    image_url = product.get('image_url') or generate_image_url(str(product.get('id', '')))
    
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
        image_url=image_url,
        article_type_norm=article_type_norm,
        color_norm=color_norm,
        gender_norm=gender_norm,
        season_norm=season_norm,
        usage_norm=usage_norm
    )


async def download_csv_only():
    """Download only the CSV file using Kaggle CLI"""
    
    print(f"\n⬇️  Downloading styles.csv to: {DATASET_DIR}")
    
    # Create directory if it doesn't exist
    DATASET_DIR.mkdir(parents=True, exist_ok=True)
    
    try:
        import subprocess
        import sys
        
        # Find kaggle executable in venv
        kaggle_exe = Path(sys.executable).parent / "kaggle.exe"
        if not kaggle_exe.exists():
            # Fallback to just "kaggle" if not found in Scripts
            kaggle_exe = "kaggle"
        
        # Prepare environment with Kaggle credentials
        env = os.environ.copy()
        
        # Clean API Key (remove KGAT_ prefix if present)
        if env.get("KAGGLE_KEY", "").startswith("KGAT_"):
            print("   ℹ️  Removing 'KGAT_' prefix from API key")
            env["KAGGLE_KEY"] = env["KAGGLE_KEY"].replace("KGAT_", "")
            
        # Ensure credentials are set
        if not env.get("KAGGLE_USERNAME") or not env.get("KAGGLE_KEY"):
            print("❌ Kaggle credentials not found in .env!")
            print("   Please add KAGGLE_USERNAME and KAGGLE_KEY to .env")
            return False

        # Use Kaggle CLI to download specific file
        cmd = [
            str(kaggle_exe), "datasets", "download", 
            "-d", "paramaggarwal/fashion-product-images-dataset",
            "-f", "styles.csv",
            "-p", str(DATASET_DIR),
            "--unzip"
        ]
        print(f"   Running: {' '.join(cmd)}")
        
        # Run with explicit environment
        subprocess.check_call(cmd, env=env)
        
        if STYLES_CSV.exists():
            print(f"✅ CSV downloaded to: {STYLES_CSV}")
            print(f"   Size: {STYLES_CSV.stat().st_size / 1024 / 1024:.2f} MB")
            return True
        else:
            print(f"❌ styles.csv not found after download")
            return False
            
    except subprocess.CalledProcessError as e:
        print(f"❌ Kaggle CLI Error (Exit Code {e.returncode})")
        print("   This usually means authentication failed or dataset not found.")
        print("\n📝 Manual download instructions:")
        print("1. Go to: https://www.kaggle.com/datasets/paramaggarwal/fashion-product-images-dataset")
        print("2. Download the dataset")
        print("3. Extract only 'styles.csv' to: database/fashion-dataset/")
        return False
    except Exception as e:
        print(f"❌ Error downloading: {e}")
        return False


async def load_fashion_dataset(driver, limit: int = 10000):
    """Load fashion products from CSV"""
    
    print(f"\n📂 Loading Fashion Dataset from {STYLES_CSV}...")
    
    if not STYLES_CSV.exists():
        print(f"❌ CSV not found. Attempting to download...")
        success = await download_csv_only()
        if not success:
            return 0
    
    # Load images.csv to get real URLs
    images_csv_path = DATASET_DIR / "images.csv"
    image_url_map = {}
    
    if images_csv_path.exists():
        print(f"   Reading images.csv from {images_csv_path}...")
        try:
            images_df = pd.read_csv(images_csv_path, on_bad_lines='skip')
            # Create a map of id -> link
            for _, row in images_df.iterrows():
                try:
                    filename = str(row['filename'])
                    link = str(row['link'])
                    product_id = filename.replace('.jpg', '')
                    image_url_map[product_id] = link
                except Exception:
                    continue
            print(f"   ✅ Loaded {len(image_url_map)} image URLs.")
        except Exception as e:
            print(f"   ⚠️ Error loading images.csv: {e}")
    else:
        print("   ⚠️ images.csv not found, will use constructed URLs.")
    
    # Load CSV
    print("   Reading CSV file...")
    try:
        df = pd.read_csv(STYLES_CSV, on_bad_lines='skip')
        df = df.dropna(subset=['id', 'articleType', 'baseColour', 'gender'])
        
        # FORCE LIMIT TO 1000
        limit = 10000
        df = df.head(limit)
        print(f"⚠️  Loading ONLY {limit} products (User requested limit)")
        
        print(f"✅ Found {len(df)} products in CSV")
        print(f"✅ Using Myntra CDN for images (no local images needed)")
        
        # Load to Neo4j
        loaded_count = 0
        async with driver.session() as session:
            for _, row in tqdm(df.iterrows(), total=len(df), desc="Loading products"):
                try:
                    product = row.to_dict()
                    product_id = str(product['id'])
                    
                    # Get real URL from map, or fallback
                    if product_id in image_url_map:
                        product['image_url'] = image_url_map[product_id]
                    else:
                        product['image_url'] = generate_image_url(product_id)

                    await session.execute_write(create_fashion_product_node, product)
                    loaded_count += 1
                except Exception as e:
                    print(f"  ⚠️ Error loading product {row['id']}: {e}")
                    continue
        
        print(f"✅ Loaded {loaded_count} fashion products to Neo4j")
        return loaded_count
        
    except Exception as e:
        print(f"❌ Error reading CSV: {e}")
        return 0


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
    
    print("🚀 Fashion Dataset Loader (CSV Only - No Images)")
    print("=" * 60)
    print("📊 Download Size: ~10 MB (instead of 25 GB)")
    print("🌐 Images: Loaded from Myntra CDN automatically")
    print("⚡ Faster: No need to download 44k images")
    print("=" * 60)
    
    # Connect to Neo4j
    driver = AsyncGraphDatabase.driver(
        NEO4J_URI,
        auth=(NEO4J_USER, NEO4J_PASSWORD)
    )
    
    try:
        # Create indexes first
        await create_indexes(driver)
        
        # Load dataset (CSV only, no images)
        total_loaded = await load_fashion_dataset(driver, limit=10000)
        
        print("=" * 60)
        print(f"🎉 Successfully loaded {total_loaded} fashion products!")
        print(f"\n💡 Next steps:")
        print(f"   1. Run: python generate_embeddings.py")
        print(f"   2. Images will load from Myntra CDN automatically")
        print(f"   3. No local images needed!")
        
    finally:
        await driver.close()


if __name__ == "__main__":
    asyncio.run(main())
