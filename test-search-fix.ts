import { searchProductsNeo4j } from './lib/neo4j';
import * as dotenv from 'dotenv';

dotenv.config();

import * as fs from 'fs';

function log(message: string) {
    console.log(message);
    fs.appendFileSync('test-search.log', message + '\n');
}

async function testSearchFix() {
    fs.writeFileSync('test-search.log', '🧪 Starting Search Fix Verification...\n');
    log('🧪 Starting Search Fix Verification...');

    // Test 1: Search "thin light" with category: 'laptop' (Simulating the bug scenario)
    log('\n--------------------------------------------------');
    log('TEST 1: "thin light" with category="laptop"');
    log('Goal: Verify that relaxed search preserves category="laptop"');
    log('--------------------------------------------------');

    try {
        const results1 = await searchProductsNeo4j("thin light", {
            category: 'laptop',
            limit: 5
        });

        log(`Found ${results1.length} results.`);

        if (results1.length === 0) {
            log('❌ FAILED: No results found.');
        } else {
            const nonLaptops = results1.filter(p => p.category.toLowerCase() !== 'laptop');
            if (nonLaptops.length > 0) {
                log('❌ FAILED: Found non-laptop products: ' + nonLaptops.map(p => `${p.name} (${p.category})`).join(', '));
            } else {
                log('✅ PASSED: All results are laptops.');
                results1.forEach(p => log(`   - ${p.name} (${p.category})`));
            }
        }

    } catch (error) {
        log('❌ ERROR in Test 1: ' + error);
    }

    // Test 2: Search with laptopType: 'Thin and Light' (Simulating new feature)
    log('\n--------------------------------------------------');
    log('TEST 2: Search with laptopType="Thin and Light"');
    log('Goal: Verify that laptopType filter works');
    log('--------------------------------------------------');

    try {
        const results2 = await searchProductsNeo4j("thin light", {
            category: 'laptop',
            laptopType: 'Thin and Light',
            limit: 5
        });

        log(`Found ${results2.length} results.`);

        if (results2.length === 0) {
            log('⚠️ WARNING: No results found for strict laptopType search. This might be due to data availability.');
        } else {
            // Check if results match the intent (might be hard to verify strictly without seeing data, but we check category)
            const nonLaptops = results2.filter(p => p.category.toLowerCase() !== 'laptop');
            if (nonLaptops.length > 0) {
                log('❌ FAILED: Found non-laptop products: ' + nonLaptops.map(p => `${p.name} (${p.category})`).join(', '));
            } else {
                log('✅ PASSED: All results are laptops.');
                results2.forEach(p => log(`   - ${p.name} [${p.laptop_type || 'N/A'}]`));
            }
        }

    } catch (error) {
        log('❌ ERROR in Test 2: ' + error);
    }

    // Test 3: Search with touchscreen: true
    log('\n--------------------------------------------------');
    log('TEST 3: Search with touchscreen=true');
    log('Goal: Verify touchscreen filter');
    log('--------------------------------------------------');

    try {
        const results3 = await searchProductsNeo4j("touchscreen laptop", {
            category: 'laptop',
            touchscreen: true,
            limit: 5
        });

        log(`Found ${results3.length} results.`);
        if (results3.length > 0) {
            results3.forEach(p => log(`   - ${p.name} [Touch: ${p.touchscreen}]`));
        } else {
            log('⚠️ No results found for touchscreen search.');
        }
    } catch (error) {
        log('❌ ERROR in Test 3: ' + error);
    }

    // Test 4: Search with GPU Model
    log('\n--------------------------------------------------');
    log('TEST 4: Search with gpuModel="RTX"');
    log('Goal: Verify GPU model filter');
    log('--------------------------------------------------');

    try {
        const results4 = await searchProductsNeo4j("gaming laptop", {
            category: 'laptop',
            gpuModel: 'RTX',
            limit: 5
        });

        log(`Found ${results4.length} results.`);
        if (results4.length > 0) {
            results4.forEach(p => log(`   - ${p.name} [GPU: ${p.gpu_model}]`));
        } else {
            log('⚠️ No results found for GPU search.');
        }
    } catch (error) {
        log('❌ ERROR in Test 4: ' + error);
    }

    // Test 5: Search with Min RAM
    log('\n--------------------------------------------------');
    log('TEST 5: Search with minRam=16');
    log('Goal: Verify RAM filter');
    log('--------------------------------------------------');

    try {
        const results5 = await searchProductsNeo4j("laptop", {
            category: 'laptop',
            minRam: 16,
            limit: 5
        });

        log(`Found ${results5.length} results.`);
        if (results5.length > 0) {
            results5.forEach(p => log(`   - ${p.name} [RAM: ${p.ram_gb}GB]`));
        } else {
            log('⚠️ No results found for RAM search.');
        }
    } catch (error) {
        log('❌ ERROR in Test 5: ' + error);
    }
}

testSearchFix().catch(console.error);
