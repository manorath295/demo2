// Fashion Search API Route for Next.js
// Calls Python backend for vector search

import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import path from 'path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
    try {
        const { query, limit = 5, gender, color, articleType } = await req.json();

        if (!query) {
            return NextResponse.json(
                { error: 'Query is required' },
                { status: 400 }
            );
        }

        // Call Python backend for fashion search
        const result = await callPythonSearch(query, limit, gender, color, articleType);

        return NextResponse.json(result);
    } catch (error) {
        console.error('Fashion search error:', error);
        return NextResponse.json(
            { error: 'Search failed', details: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}

async function callPythonSearch(
    query: string,
    limit: number,
    gender?: string,
    color?: string,
    articleType?: string
): Promise<any> {
    return new Promise((resolve, reject) => {
        const pythonScript = path.join(process.cwd(), 'backend', 'tools', 'search_wrapper.py');
        const venvPython = path.join(process.cwd(), 'venv', 'Scripts', 'python.exe');

        // Use venv Python if it exists, otherwise use system Python
        const pythonPath = require('fs').existsSync(venvPython) ? venvPython : 'python';

        const args = [
            pythonScript,
            query,
            limit.toString(),
            gender || '',
            color || '',
            articleType || ''
        ];

        const python = spawn(pythonPath, args, {
            cwd: process.cwd(),
        });

        let output = '';
        let error = '';

        python.stdout.on('data', (data) => {
            output += data.toString();
        });

        python.stderr.on('data', (data) => {
            error += data.toString();
        });

        python.on('close', (code) => {
            if (code !== 0) {
                console.error('Python error:', error);
                reject(new Error(error || 'Python script failed'));
            } else {
                try {
                    const result = JSON.parse(output);
                    resolve(result);
                } catch (e) {
                    console.error('Failed to parse Python output:', output);
                    reject(new Error('Failed to parse Python output'));
                }
            }
        });

        python.on('error', (err) => {
            console.error('Failed to start Python process:', err);
            reject(err);
        });
    });
}

// GET endpoint for testing
export async function GET() {
    return NextResponse.json({
        message: 'Fashion Search API',
        endpoints: {
            POST: {
                description: 'Search fashion products',
                body: {
                    query: 'string (required)',
                    limit: 'number (optional, default: 5)',
                    gender: 'string (optional)',
                    color: 'string (optional)',
                    articleType: 'string (optional)'
                }
            }
        }
    });
}
