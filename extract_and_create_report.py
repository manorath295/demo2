#!/usr/bin/env python3
"""
Extract content from BTP presentation PDF and create detailed markdown report
"""

def extract_pdf_content(pdf_path):
    """Try multiple PDF libraries to extract text"""
    text_by_page = []
    
    # Try pypdf first
    try:
        from pypdf import PdfReader
        reader = PdfReader(pdf_path)
        print(f"✅ Using pypdf - Found {len(reader.pages)} pages")
        for i, page in enumerate(reader.pages):
            text = page.extract_text()
            text_by_page.append((i+1, text))
        return text_by_page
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
                text_by_page.append((i+1, text))
        return text_by_page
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
                text_by_page.append((i+1, text))
        return text_by_page
    except ImportError:
        print("❌ No PDF library found. Please install one: pip install pypdf")
    except Exception as e:
        print(f"❌ pdfplumber error: {e}")
    
    return None

def create_markdown_report(text_by_page, output_path):
    """Create comprehensive markdown report from extracted text"""
    
    with open(output_path, 'w', encoding='utf-8') as f:
        f.write("# BTP Final Presentation - Detailed Report\n\n")
        f.write("## Table of Contents\n\n")
        f.write("1. [Presentation Slides](#presentation-slides)\n")
        f.write("2. [Problems Faced](#problems-faced)\n")
        f.write("3. [Conclusion](#conclusion)\n")
        f.write("4. [Future Scope](#future-scope)\n\n")
        f.write("---\n\n")
        
        # Write all slides
        f.write("## Presentation Slides\n\n")
        for page_num, text in text_by_page:
            f.write(f"### Slide {page_num}\n\n")
            f.write(f"```\n{text}\n```\n\n")
            f.write("---\n\n")
        
        # Add sections to be filled
        f.write("## Problems Faced\n\n")
        f.write("### Technical Challenges\n\n")
        f.write("**TODO: Expand this section with:**\n")
        f.write("- Database integration issues\n")
        f.write("- LangGraph implementation challenges\n")
        f.write("- Neo4j vector search optimization\n")
        f.write("- Frontend-backend integration\n\n")
        
        f.write("### Data-Related Issues\n\n")
        f.write("**TODO: Expand this section with:**\n")
        f.write("- Data quality and cleaning\n")
        f.write("- Embedding generation performance\n")
        f.write("- Search accuracy tuning\n\n")
        
        f.write("---\n\n")
        
        f.write("## Conclusion\n\n")
        f.write("**TODO: Write comprehensive conclusion covering:**\n")
        f.write("- Project achievements\n")
        f.write("- Key learnings\n")
        f.write("- Impact and benefits\n")
        f.write("- How objectives were met\n\n")
        
        f.write("---\n\n")
        
        f.write("## Future Scope\n\n")
        f.write("### Short-term Enhancements\n\n")
        f.write("**TODO: Add immediate improvements:**\n")
        f.write("- Additional product categories\n")
        f.write("- Enhanced personalization\n")
        f.write("- Mobile app development\n\n")
        
        f.write("### Long-term Vision\n\n")
        f.write("**TODO: Add future possibilities:**\n")
        f.write("- Multi-language support\n")
        f.write("- Voice-based interaction\n")
        f.write("- AR/VR integration for product visualization\n")
        f.write("- Advanced analytics and insights\n\n")

if __name__ == "__main__":
    pdf_path = r"E:\sales-ai-agent1\BTP_Final_End_Sem.pdf"
    output_path = r"E:\sales-ai-agent1\BTP_Report.md"
    
    print("🔍 Extracting PDF content...")
    text_by_page = extract_pdf_content(pdf_path)
    
    if text_by_page:
        print(f"✅ Extracted {len(text_by_page)} pages")
        print("📝 Creating markdown report...")
        create_markdown_report(text_by_page, output_path)
        print(f"✅ Report created: {output_path}")
        print("\n📋 Next steps:")
        print("1. Review the extracted slide content")
        print("2. Fill in the TODO sections for Problems, Conclusion, and Future Scope")
        print("3. Add any missing details or expand on key points")
    else:
        print("❌ Failed to extract PDF. Please install a PDF library:")
        print("   pip install pypdf")
