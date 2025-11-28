"""
Analyze the fashion dataset to extract unique values for each column.
This helps us understand what values exist in the database for better query matching.
"""

import pandas as pd
from pathlib import Path
import json

# Path to the dataset
DATASET_DIR = Path(__file__).parent / "database" / "fashion-dataset"
STYLES_CSV = DATASET_DIR / "styles.csv"

def analyze_dataset():
    """Analyze the dataset and extract unique values for each column"""
    
    print("📊 Analyzing Fashion Dataset...")
    print("=" * 60)
    
    # Load the CSV
    df = pd.read_csv(STYLES_CSV, on_bad_lines='skip')
    
    print(f"\n📈 Total Products: {len(df):,}")
    print(f"📋 Columns: {list(df.columns)}\n")
    
    # Analyze each column
    analysis = {}
    
    for column in df.columns:
        unique_values = df[column].dropna().unique()
        value_counts = df[column].value_counts()
        
        print(f"\n{'='*60}")
        print(f"📌 Column: {column}")
        print(f"   Total Unique Values: {len(unique_values)}")
        print(f"   Top 20 Values:")
        
        for value, count in value_counts.head(20).items():
            percentage = (count / len(df)) * 100
            print(f"      • {value}: {count:,} ({percentage:.1f}%)")
        
        # Store in analysis dict
        analysis[column] = {
            'unique_count': len(unique_values),
            'top_values': value_counts.head(50).to_dict(),
            'all_unique': sorted([str(v) for v in unique_values if pd.notna(v)])
        }
    
    # Save analysis to JSON
    output_file = Path(__file__).parent / "dataset_analysis.json"
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(analysis, f, indent=2, ensure_ascii=False)
    
    print(f"\n{'='*60}")
    print(f"✅ Analysis saved to: {output_file}")
    print("=" * 60)
    
    # Print key insights
    print("\n🎯 KEY INSIGHTS FOR SYSTEM PROMPT:")
    print("=" * 60)
    
    print("\n1. ARTICLE TYPES (productType):")
    article_types = analysis['articleType']['all_unique'][:30]
    print(f"   {', '.join(article_types)}")
    
    print("\n2. USAGE/OCCASION:")
    usage_values = analysis['usage']['all_unique']
    print(f"   {', '.join(usage_values)}")
    
    print("\n3. COLORS (baseColour):")
    colors = analysis['baseColour']['all_unique'][:30]
    print(f"   {', '.join(colors)}")
    
    print("\n4. GENDERS:")
    genders = analysis['gender']['all_unique']
    print(f"   {', '.join(genders)}")
    
    print("\n5. SEASONS:")
    seasons = analysis['season']['all_unique']
    print(f"   {', '.join(seasons)}")
    
    print("\n6. MASTER CATEGORIES:")
    master_cats = analysis['masterCategory']['all_unique']
    print(f"   {', '.join(master_cats)}")
    
    print("\n7. SUB CATEGORIES:")
    sub_cats = analysis['subCategory']['all_unique'][:20]
    print(f"   {', '.join(sub_cats)}")

if __name__ == "__main__":
    analyze_dataset()
