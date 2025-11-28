"""
Clear all FashionProduct nodes from Neo4j
Run this before reloading the dataset
"""

import asyncio
from neo4j import AsyncGraphDatabase
from dotenv import load_dotenv
import os

load_dotenv()

NEO4J_URI = os.getenv("NEO4J_URI", "bolt://localhost:7687")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD")

async def clear_fashion_products():
    driver = AsyncGraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
    
    try:
        async with driver.session() as session:
            # Delete all FashionProduct nodes
            result = await session.run("MATCH (p:FashionProduct) RETURN count(p) as count")
            record = await result.single()
            count = record['count']
            
            print(f"🗑️  Found {count} FashionProduct nodes")
            
            if count > 0:
                print("🗑️  Deleting all FashionProduct nodes...")
                await session.run("MATCH (p:FashionProduct) DETACH DELETE p")
                print("✅ All FashionProduct nodes deleted!")
            else:
                print("ℹ️  No FashionProduct nodes to delete")
                
    finally:
        await driver.close()

if __name__ == "__main__":
    asyncio.run(clear_fashion_products())
