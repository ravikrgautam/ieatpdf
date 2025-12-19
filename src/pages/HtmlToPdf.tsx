import { useState, useCallback, useRef, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import {
    FileCode,
    Upload,
    Code,
    Eye,
    Download,
    ArrowLeft,
    RefreshCw,
    Copy,
    Check,
    FileText,
    Trash2
} from 'lucide-react'
import { Link } from 'react-router-dom'

const defaultHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>My PDF Document</title>
  <style>
    body {
      font-family: 'Arial', sans-serif;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px;
      color: #333;
    }
    h1 {
      color: #0ea5e9;
      border-bottom: 2px solid #0ea5e9;
      padding-bottom: 10px;
    }
    h2 {
      color: #6366f1;
      margin-top: 30px;
    }
    p {
      line-height: 1.8;
      margin: 15px 0;
    }
    .highlight {
      background: linear-gradient(120deg, #a78bfa22 0%, #f472b622 100%);
      padding: 20px;
      border-radius: 8px;
      border-left: 4px solid #8b5cf6;
    }
    ul {
      margin: 20px 0;
      padding-left: 20px;
    }
    li {
      margin: 10px 0;
    }
    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      text-align: center;
      font-size: 0.875rem;
      color: #6b7280;
    }
  </style>
</head>
<body>
  <h1>📄 PDF Master Document</h1>
  
  <p>This is a sample HTML document that demonstrates the power of the HTML to PDF converter. Edit this content or paste your own HTML code!</p>
  
  <h2>Features</h2>
  <ul>
    <li>✅ Live preview as you type</li>
    <li>✅ Full CSS support</li>
    <li>✅ Custom fonts and styling</li>
    <li>✅ 100% client-side processing</li>
  </ul>
  
  <div class="highlight">
    <strong>💡 Pro Tip:</strong> Your HTML can include custom CSS styles, images, and complex layouts. The converter will faithfully reproduce them in your PDF.
  </div>
  
  <h2>Privacy First</h2>
  <p>All conversion happens directly in your browser. Your HTML content never leaves your device, ensuring complete privacy and security.</p>
  
  <div class="footer">
    Generated with PDF Master • Your Privacy-First PDF Toolkit
  </div>
</body>
</html>`

export default function HtmlToPdf() {
    const [inputMode, setInputMode] = useState<'editor' | 'upload'>('editor')
    const [htmlContent, setHtmlContent] = useState(defaultHtml)
    const [fileName, setFileName] = useState<string>('')
    const [isConverting, setIsConverting] = useState(false)
    const [copied, setCopied] = useState(false)
    const previewRef = useRef<HTMLIFrameElement>(null)

    // Handle file upload
    const onDrop = useCallback((acceptedFiles: File[]) => {
        const file = acceptedFiles[0]
        if (file) {
            setFileName(file.name)
            const reader = new FileReader()
            reader.onload = (e) => {
                const content = e.target?.result as string
                setHtmlContent(content)
                setInputMode('editor') // Switch to editor to show content
            }
            reader.readAsText(file)
        }
    }, [])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'text/html': ['.html', '.htm'],
        },
        multiple: false,
    })

    // Update preview when content changes
    useEffect(() => {
        if (previewRef.current) {
            const doc = previewRef.current.contentDocument
            if (doc) {
                doc.open()
                doc.write(htmlContent)
                doc.close()
            }
        }
    }, [htmlContent])

    // Copy HTML to clipboard
    const copyToClipboard = async () => {
        await navigator.clipboard.writeText(htmlContent)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    // Convert to PDF
    const handleConvert = async () => {
        if (!htmlContent.trim()) return

        setIsConverting(true)
        try {
            // Dynamic import html2pdf.js
            const html2pdf = (await import('html2pdf.js')).default

            // Create a temporary container to render the HTML with styles
            const container = document.createElement('div')
            container.style.position = 'absolute'
            container.style.left = '-9999px'
            container.style.top = '0'
            container.style.width = '210mm' // A4 width
            container.style.background = 'white'
            document.body.appendChild(container)

            // Parse the HTML and extract body content with styles
            const parser = new DOMParser()
            const doc = parser.parseFromString(htmlContent, 'text/html')

            // Get all styles from the HTML
            const styles = doc.querySelectorAll('style')
            const styleContent = Array.from(styles).map(s => s.textContent).join('\n')

            // Create a wrapper with the styles embedded
            const wrapper = document.createElement('div')
            wrapper.innerHTML = `
                <style>
                    * { box-sizing: border-box; }
                    ${styleContent}
                </style>
                ${doc.body.innerHTML}
            `
            container.appendChild(wrapper)

            const opt = {
                margin: [10, 10, 10, 10],
                filename: fileName ? fileName.replace('.html', '.pdf') : 'document.pdf',
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: {
                    scale: 2,
                    useCORS: true,
                    logging: false,
                    letterRendering: true,
                    allowTaint: true
                },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
            }

            await html2pdf().set(opt).from(wrapper).save()

            // Clean up
            document.body.removeChild(container)
        } catch (error) {
            console.error('Conversion error:', error)
        } finally {
            setIsConverting(false)
        }
    }

    // Reset to default
    const resetContent = () => {
        setHtmlContent(defaultHtml)
        setFileName('')
    }

    // Clear content
    const clearContent = () => {
        setHtmlContent('')
        setFileName('')
    }

    return (
        <div className="min-h-screen py-8">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Header */}
                <div className="mb-8">
                    <Link to="/" className="inline-flex items-center text-dark-400 hover:text-white mb-4 transition-colors">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Dashboard
                    </Link>
                    <div className="flex items-center space-x-4">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-500 
                          flex items-center justify-center shadow-lg shadow-green-500/25">
                            <FileCode className="w-7 h-7 text-white" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-white">HTML to PDF</h1>
                            <p className="text-dark-400">Convert HTML code to PDF with live preview</p>
                        </div>
                    </div>
                </div>

                {/* Main Content */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Input Panel */}
                    <div className="glass rounded-2xl p-6">
                        {/* Mode Tabs */}
                        <div className="flex items-center space-x-2 mb-4">
                            <button
                                onClick={() => setInputMode('editor')}
                                className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-medium transition-all ${inputMode === 'editor'
                                    ? 'bg-primary-500/20 text-primary-400'
                                    : 'text-dark-400 hover:text-white hover:bg-white/5'
                                    }`}
                            >
                                <Code className="w-4 h-4" />
                                <span>Code Editor</span>
                            </button>
                            <button
                                onClick={() => setInputMode('upload')}
                                className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-medium transition-all ${inputMode === 'upload'
                                    ? 'bg-primary-500/20 text-primary-400'
                                    : 'text-dark-400 hover:text-white hover:bg-white/5'
                                    }`}
                            >
                                <Upload className="w-4 h-4" />
                                <span>Upload File</span>
                            </button>
                        </div>

                        {/* Upload Zone */}
                        {inputMode === 'upload' && (
                            <div
                                {...getRootProps()}
                                className={`dropzone mb-4 min-h-[200px] ${isDragActive ? 'active' : ''}`}
                            >
                                <input {...getInputProps()} />
                                <Upload className={`w-12 h-12 mb-4 ${isDragActive ? 'text-primary-400' : 'text-dark-500'}`} />
                                {isDragActive ? (
                                    <p className="text-primary-400 font-medium">Drop your HTML file here...</p>
                                ) : (
                                    <>
                                        <p className="text-white font-medium mb-2">Drag & drop an HTML file here</p>
                                        <p className="text-dark-400 text-sm">or click to browse</p>
                                    </>
                                )}
                                {fileName && (
                                    <div className="mt-4 flex items-center space-x-2 text-green-400">
                                        <FileText className="w-4 h-4" />
                                        <span className="text-sm">{fileName}</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Code Editor */}
                        <div className="relative">
                            <div className="absolute top-3 right-3 flex items-center space-x-2 z-10">
                                <button
                                    onClick={copyToClipboard}
                                    className="p-2 rounded-lg bg-dark-800 hover:bg-dark-700 text-dark-400 hover:text-white transition-colors"
                                    title="Copy HTML"
                                >
                                    {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                                </button>
                                <button
                                    onClick={resetContent}
                                    className="p-2 rounded-lg bg-dark-800 hover:bg-dark-700 text-dark-400 hover:text-white transition-colors"
                                    title="Reset to default"
                                >
                                    <RefreshCw className="w-4 h-4" />
                                </button>
                                <button
                                    onClick={clearContent}
                                    className="p-2 rounded-lg bg-dark-800 hover:bg-red-500/20 text-dark-400 hover:text-red-400 transition-colors"
                                    title="Clear content"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                            <textarea
                                value={htmlContent}
                                onChange={(e) => setHtmlContent(e.target.value)}
                                className="code-editor min-h-[500px] w-full"
                                placeholder="Paste or write your HTML code here..."
                                spellCheck={false}
                            />
                        </div>

                        {/* Convert Button */}
                        <button
                            onClick={handleConvert}
                            disabled={!htmlContent.trim() || isConverting}
                            className="w-full mt-4 btn-primary flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isConverting ? (
                                <>
                                    <RefreshCw className="w-5 h-5 animate-spin" />
                                    <span>Converting...</span>
                                </>
                            ) : (
                                <>
                                    <Download className="w-5 h-5" />
                                    <span>Convert to PDF</span>
                                </>
                            )}
                        </button>
                    </div>

                    {/* Preview Panel */}
                    <div className="glass rounded-2xl p-6">
                        <div className="flex items-center space-x-2 mb-4">
                            <Eye className="w-5 h-5 text-primary-400" />
                            <h2 className="text-lg font-semibold text-white">Live Preview</h2>
                        </div>
                        <div className="bg-white rounded-xl overflow-hidden shadow-inner" style={{ height: '600px' }}>
                            <iframe
                                ref={previewRef}
                                title="HTML Preview"
                                className="w-full h-full border-0"
                                sandbox="allow-same-origin"
                            />
                        </div>
                        <p className="mt-3 text-xs text-dark-500 text-center">
                            🔒 Preview rendered locally • No data sent to any server
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}
