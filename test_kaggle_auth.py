import os
from dotenv import load_dotenv
import subprocess

load_dotenv()

print(f"User: {os.getenv('KAGGLE_USERNAME')}")
key = os.getenv('KAGGLE_KEY')
print(f"Key length: {len(key) if key else 0}")
print(f"Key prefix: {key[:4] if key else 'None'}")

# Try to list datasets
env = os.environ.copy()
try:
    print("\nTesting Kaggle Auth...")
    result = subprocess.run(
        ["kaggle", "datasets", "list", "--max-size", "1000"], 
        env=env, 
        capture_output=True, 
        text=True
    )
    if result.returncode == 0:
        print("✅ Kaggle Auth Success!")
        print(result.stdout[:200])
    else:
        print("❌ Kaggle Auth Failed")
        print(result.stderr)
except Exception as e:
    print(f"Error: {e}")
