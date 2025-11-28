"""
Quick Setup Script - Fashion Dataset (CSV Only)
Automatically downloads CSV and sets up everything
No 25 GB download needed!
"""

import subprocess
import sys
from pathlib import Path

def install_dependencies():
    """Install required packages"""
    print("📦 Installing dependencies...")
    packages = ["kagglehub", "pandas", "neo4j", "python-dotenv", "tqdm", "sentence-transformers"]
    
    for package in packages:
        try:
            subprocess.check_call([sys.executable, "-m", "pip", "install", package, "-q"])
            print(f"  ✅ {package}")
        except:
            print(f"  ⚠️ Failed to install {package}")

def setup_kaggle_api():
    """Guide user to setup Kaggle API"""
    print("\n🔑 Kaggle API Setup")
    print("=" * 60)
    
    kaggle_dir = Path.home() / ".kaggle"
    kaggle_json = kaggle_dir / "kaggle.json"
    
    if kaggle_json.exists():
        print("✅ Kaggle API key already configured!")
        return True
    
    print("📝 To download the dataset, you need a Kaggle API key:")
    print()
    print("1. Go to: https://www.kaggle.com/settings")
    print("2. Scroll to 'API' section")
    print("3. Click 'Create New API Token'")
    print("4. Download kaggle.json")
    print("5. Place it in:", kaggle_dir)
    print()
    
    response = input("Have you completed these steps? (y/n): ")
    
    if response.lower() == 'y':
        if kaggle_json.exists():
            print("✅ Kaggle API key found!")
            return True
        else:
            print(f"❌ kaggle.json not found in {kaggle_dir}")
            print("   Please place kaggle.json in the correct location and run again.")
            return False
    else:
        print("⚠️ Please complete the setup and run this script again.")
        return False

def run_loader():
    """Run the CSV-only loader"""
    print("\n🚀 Running Fashion Dataset Loader (CSV Only)...")
    print("=" * 60)
    
    try:
        subprocess.check_call([sys.executable, "load_fashion_dataset_csv_only.py"])
        return True
    except Exception as e:
        print(f"❌ Error running loader: {e}")
        return False

def run_embeddings():
    """Run embedding generator"""
    print("\n🧠 Generating Embeddings...")
    print("=" * 60)
    
    response = input("Generate embeddings now? (y/n): ")
    
    if response.lower() == 'y':
        try:
            subprocess.check_call([sys.executable, "generate_embeddings.py"])
            return True
        except Exception as e:
            print(f"❌ Error generating embeddings: {e}")
            return False
    else:
        print("⚠️ Skipping embedding generation")
        print("   Run manually later with: python generate_embeddings.py")
        return False

def main():
    """Main setup flow"""
    print("🎯 Fashion Dataset Quick Setup")
    print("=" * 60)
    print("📊 Download Size: ~10 MB (not 25 GB!)")
    print("🌐 Images: From Myntra CDN")
    print("=" * 60)
    print()
    
    # Step 1: Install dependencies
    install_dependencies()
    
    # Step 2: Setup Kaggle API
    if not setup_kaggle_api():
        return
    
    # Step 3: Run loader
    if not run_loader():
        return
    
    # Step 4: Generate embeddings
    run_embeddings()
    
    print("\n" + "=" * 60)
    print("🎉 Setup Complete!")
    print("=" * 60)
    print("\n💡 Next steps:")
    print("   1. Integrate with your agent")
    print("   2. Test search queries")
    print("   3. Build frontend UI")

if __name__ == "__main__":
    main()
