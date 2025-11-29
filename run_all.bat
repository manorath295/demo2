@echo off
echo ========================================
echo   Auto-Run: Load Fashion + Embeddings
echo ========================================
echo.

echo [1/2] Loading 20,000 fashion products to Neo4j...
python load_fashion_dataset_csv_only.py

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ❌ ERROR: Fashion dataset loading failed!
    echo Check the error above and try again.
    pause
    exit /b 1
)

echo.
echo ✅ Fashion products loaded successfully!
echo.
echo [2/2] Generating embeddings for all products...
python generate_embeddings.py

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ❌ ERROR: Embedding generation failed!
    echo Check the error above and try again.
    pause
    exit /b 1
)

echo.
echo ========================================
echo   ✅ ALL DONE! 
echo   - 20,000 fashion products loaded
echo   - Embeddings generated
echo   - Ready to use!
echo ========================================
echo.
pause
