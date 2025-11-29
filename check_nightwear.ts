
import { driver, auth } from 'neo4j-driver';
import dotenv from 'dotenv';

dotenv.config();

async function checkCategories() {
    const uri = process.env.NEO4J_URI || 'bolt://localhost:7687';
    const user = process.env.NEO4J_USER || 'neo4j';
    const password = process.env.NEO4J_PASSWORD || 'password';

    const neo4jDriver = driver(uri, auth.basic(user, password));
    const session = neo4jDriver.session();

    try {
        console.log('Checking for nightwear-related categories...');

        const query = `
            MATCH (p)
            WHERE (p:Product OR p:FashionProduct)
            AND (
                toLower(p.articleType) CONTAINS 'night' 
                OR toLower(p.articleType) CONTAINS 'sleep'
                OR toLower(p.articleType) CONTAINS 'lounge'
                OR toLower(p.articleType) CONTAINS 'inner'
                OR toLower(p.product_type) CONTAINS 'night'
                OR toLower(p.product_type) CONTAINS 'sleep'
            )
            RETURN DISTINCT p.articleType as type, count(p) as count
            ORDER BY count DESC
            LIMIT 100
        `;

        const result = await session.run(query);

        if (result.records.length === 0) {
            console.log('No products found.');
        } else {
            console.log('Found articleTypes:');
            result.records.forEach(record => {
                console.log(`- ${record.get('type')} (Count: ${record.get('count')})`);
            });
        }

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await session.close();
        await neo4jDriver.close();
    }
}

checkCategories();
