#!/usr/bin/env python3
"""
Extract and analyze BTP Report Sample PDF
"""

def extract_pdf_with_multiple_libraries(pdf_path):
    """Try multiple PDF libraries to extract text"""
    text_by_page = []
    
    # Try pypdf first
    try:
        from pypdf import PdfReader
        reader = PdfReader(pdf_path)
        print(f"✅ Using pypdf - Found {len(reader.pages)} pages")
        for i, page in enumerate(reader.pages):
            text = page.extract_text()
            if text.strip():
                text_by_page.append({
                    'page': i+1,
                    'text': text,
                    'char_count': len(text)
                })
        return text_by_page, 'pypdf'
    except ImportError:
        print("⚠️ pypdf not found, trying PyPDF2...")
    except Exception as e:
        print(f"❌ pypdf error: {e}")
    
    # Try PyPDF2
    try:
        import PyPDF2
        with open(pdf_path, 'rb') as file:
            reader = PyPDF2.PdfReader(file)
            print(f"✅ Using PyPDF2 - Found {len(reader.pages)} pages")
            for i, page in enumerate(reader.pages):
                text = page.extract_text()
                if text.strip():
                    text_by_page.append({
                        'page': i+1,
                        'text': text,
                        'char_count': len(text)
                    })
        return text_by_page, 'PyPDF2'
    except ImportError:
        print("⚠️ PyPDF2 not found, trying pdfplumber...")
    except Exception as e:
        print(f"❌ PyPDF2 error: {e}")
    
    # Try pdfplumber
    try:
        import pdfplumber
        with pdfplumber.open(pdf_path) as pdf:
            print(f"✅ Using pdfplumber - Found {len(pdf.pages)} pages")
            for i, page in enumerate(pdf.pages):
                text = page.extract_text()
                if text and text.strip():
                    text_by_page.append({
                        'page': i+1,
                        'text': text,
                        'char_count': len(text)
                    })
        return text_by_page, 'pdfplumber'
    except ImportError:
        print("❌ No PDF library found. Installing pypdf...")
        import subprocess
        subprocess.run(['pip', 'install', 'pypdf'], check=True)
        return extract_pdf_with_multiple_libraries(pdf_path)
    except Exception as e:
        print(f"❌ pdfplumber error: {e}")
    
    return None, None

if __name__ == "__main__":
    pdf_path = r"E:\sales-ai-agent1\BTP Report Sample_Updated.docx (1).pdf"
    output_txt = r"E:\sales-ai-agent1\BTP_Sample_Extracted.txt"
    
    print("🔍 Extracting PDF content...")
    pages, library = extract_pdf_with_multiple_libraries(pdf_path)
    
    if pages:
        print(f"✅ Extracted {len(pages)} pages using {library}")
        
        # Write to text file for analysis
        with open(output_txt, 'w', encoding='utf-8') as f:
            f.write(f"BTP Report Sample - Extracted Content\n")
            f.write(f"Total Pages: {len(pages)}\n")
            f.write(f"Extraction Library: {library}\n")
            f.write("="*80 + "\n\n")
            
            for page_data in pages:
                f.write(f"\n{'='*80}\n")
                f.write(f"PAGE {page_data['page']} ({page_data['char_count']} characters)\n")
                f.write(f"{'='*80}\n\n")
                f.write(page_data['text'])
                f.write("\n\n")
        
        print(f"✅ Content saved to: {output_txt}")
        print("\n📊 Summary:")
        print(f"   Total pages: {len(pages)}")
        print(f"   Total characters: {sum(p['char_count'] for p in pages):,}")
        print(f"\n📝 Next: I will analyze this content and create a comprehensive report")
        
    else:
        print("❌ Failed to extract PDF")
