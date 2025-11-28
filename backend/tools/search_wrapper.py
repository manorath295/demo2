#!/usr/bin/env python3
"""
Python CLI wrapper for fashion search
Called by Next.js API route
"""

import sys
import json
import asyncio
import os
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent))

from fashion_search import search_fashion_products, close_connections

async def main():
    try:
        # Get arguments from command line
        query = sys.argv[1] if len(sys.argv) > 1 else ""
        limit = int(sys.argv[2]) if len(sys.argv) > 2 else 5
        gender = sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] else None
        color = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4] else None
        article_type = sys.argv[5] if len(sys.argv) > 5 and sys.argv[5] else None
        
        if not query:
            print(json.dumps({"error": "Query is required"}))
            sys.exit(1)
        
        # Search products
        result = await search_fashion_products(
            query=query,
            limit=limit,
            gender=gender,
            color=color,
            article_type=article_type
        )
        
        # Output JSON to stdout
        print(json.dumps(result, ensure_ascii=False))
        
    except Exception as e:
        # Output error as JSON
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)
    finally:
        # Close connections
        await close_connections()

if __name__ == "__main__":
    asyncio.run(main())
