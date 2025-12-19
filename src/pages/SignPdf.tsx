import { useState, useCallback, useRef, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument } from 'pdf-lib'
import * as pdfjsLib from 'pdfjs-dist'
import {
    PenTool,
    Upload,
    ArrowLeft,
    Download,
    RefreshCw,
    FileText,
    AlertCircle,
    X,
    Trash2,
    ChevronLeft,
    ChevronRight,
    Type,
    Image as ImageIcon,
    Copy,
    Move,
    Check,
    Minimize2,
    Maximize2
} from 'lucide-react'
import { Link } from 'react-router-dom'

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
).toString()

interface Signature {
    id: string
    data: string // data URL
    x: number
    y: number
    width: number
    height: number
    pageNumber: number
}

// Handwriting fonts available
const FONTS = [
    { name: 'Dancing Script', class: 'font-dancing' },
    { name: 'Great Vibes', class: 'font-great-vibes' },
    { name: 'Sacramento', class: 'font-sacramento' },
    { name: 'Parisienne', class: 'font-parisienne' },
    { name: 'Allura', class: 'font-allura' },
    { name: 'Alex Brush', class: 'font-alex' },
    { name: 'Satisfy', class: 'font-satisfy' },
    { name: 'Homemade Apple', class: 'font-homemade' },
    { name: 'Cedarville Cursive', class: 'font-cedarville' },
    { name: 'La Belle Aurore', class: 'font-labelle' },
]

export default function SignPdf() {
    const [file, setFile] = useState<File | null>(null)
    const [pageCount, setPageCount] = useState(0)
    const [currentPage, setCurrentPage] = useState(1)
    const [pageImage, setPageImage] = useState<string>('')
    const [isProcessing, setIsProcessing] = useState(false)
    const [error, setError] = useState('')
    const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null)
    const [pageSize, setPageSize] = useState({ width: 0, height: 0 })

    // UI state
    const [activeTab, setActiveTab] = useState<'draw' | 'type' | 'upload'>('draw')

    // Signatures state
    const [signatures, setSignatures] = useState<Signature[]>([])
    const [selectedSignatureId, setSelectedSignatureId] = useState<string | null>(null)
    const [textSignature, setTextSignature] = useState('')
    const [selectedFont, setSelectedFont] = useState(FONTS[0])

    // Drawing pad state
    const [isDrawing, setIsDrawing] = useState(false)
    const signatureCanvasRef = useRef<HTMLCanvasElement>(null)
    const containerRef = useRef<HTMLDivElement>(null)

    // File upload
    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        const uploadedFile = acceptedFiles[0]
        if (uploadedFile) {
            setFile(uploadedFile)
            setError('')
            setSignatures([])

            try {
                const arrayBuffer = await uploadedFile.arrayBuffer()
                setPdfBytes(arrayBuffer)
                // Use slice(0) to prevent detachment
                const pdf = await pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise
                setPageCount(pdf.numPages)
                setCurrentPage(1)
            } catch (err) {
                setError('Failed to read PDF. Please ensure the file is valid.')
                setFile(null)
            }
        }
    }, [])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: { 'application/pdf': ['.pdf'] },
        multiple: false,
    })

    // Render page
    useEffect(() => {
        if (!pdfBytes || currentPage < 1) return

        const renderPage = async () => {
            try {
                // Use slice(0) to prevent detachment
                const pdf = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise
                const page = await pdf.getPage(currentPage)

                // Calculate scale to fit container width
                const containerWidth = containerRef.current?.clientWidth || 800
                const viewport = page.getViewport({ scale: 1 })
                const scale = Math.min((containerWidth - 48) / viewport.width, 1.5)

                const scaledViewport = page.getViewport({ scale })
                setPageSize({ width: scaledViewport.width, height: scaledViewport.height })

                const canvas = document.createElement('canvas')
                const context = canvas.getContext('2d')!
                canvas.height = scaledViewport.height
                canvas.width = scaledViewport.width

                await page.render({
                    canvasContext: context,
                    viewport: scaledViewport,
                }).promise

                setPageImage(canvas.toDataURL('image/png'))
            } catch (err) {
                console.error('Error rendering page:', err)
            }
        }

        renderPage()
    }, [pdfBytes, currentPage])

    // --- Tab 1: Draw Signature Logic ---
    const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = signatureCanvasRef.current
        if (!canvas) return

        setIsDrawing(true)
        const rect = canvas.getBoundingClientRect()
        const ctx = canvas.getContext('2d')!
        ctx.beginPath()
        ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top)
    }

    const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!isDrawing) return
        const canvas = signatureCanvasRef.current
        if (!canvas) return

        const rect = canvas.getBoundingClientRect()
        const ctx = canvas.getContext('2d')!
        ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top)
        ctx.strokeStyle = '#000000'
        ctx.lineWidth = 2
        ctx.lineCap = 'round'
        ctx.stroke()
    }

    const stopDrawing = () => setIsDrawing(false)

    const clearDrawing = () => {
        const canvas = signatureCanvasRef.current
        if (canvas) {
            const ctx = canvas.getContext('2d')!
            ctx.clearRect(0, 0, canvas.width, canvas.height)
        }
    }

    const addDrawingToPdf = () => {
        const canvas = signatureCanvasRef.current
        if (canvas) {
            // Check if canvas is empty
            const blank = document.createElement('canvas');
            blank.width = canvas.width;
            blank.height = canvas.height;
            if (canvas.toDataURL() === blank.toDataURL()) return;

            addSignature(canvas.toDataURL('image/png'))
            clearDrawing()
            setActiveTab('draw') // Stay on tab or auto-switch?
        }
    }

    // --- Tab 2: Type Signature Logic ---
    const addTypedSignature = async () => {
        if (!textSignature.trim()) return

        // Create a canvas to render the text as an image
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')!

        // Measure text roughly
        ctx.font = `48px "${selectedFont.name}"`
        const textMetrics = ctx.measureText(textSignature)

        canvas.width = textMetrics.width + 40
        canvas.height = 100 // Sufficient height for handwriting fonts

        // Redraw with correct size
        // Need to load the font explicitly or ensure it's loaded in canvas context
        // Since it's in CSS, browser should have it. 
        ctx.font = `48px "${selectedFont.name}"`
        ctx.fillStyle = '#000000'
        ctx.textBaseline = 'middle'
        ctx.fillText(textSignature, 20, 50)

        addSignature(canvas.toDataURL('image/png'))
        setTextSignature('')
    }

    // --- Tab 3: Upload Signature Logic ---
    const [uploadedImage, setUploadedImage] = useState<string | null>(null)

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) {
            const reader = new FileReader()
            reader.onload = (event) => {
                if (event.target?.result) {
                    setUploadedImage(event.target.result as string)
                    setActiveTab('upload')
                }
            }
            reader.readAsDataURL(file)
        }
    }

    const clearUploadedImage = () => {
        setUploadedImage(null)
    }

    const addUploadedSignature = () => {
        if (uploadedImage) {
            addSignature(uploadedImage)
        }
    }

    // --- Common Signature Logic ---
    const addSignature = (dataUrl: string) => {
        const width = 200
        const height = 80
        // Center on the page
        const x = (pageSize.width - width) / 2
        const y = (pageSize.height - height) / 2

        const newSignature: Signature = {
            id: `sig-${Date.now()}`,
            data: dataUrl,
            x: Math.max(0, x),
            y: Math.max(0, y),
            width,
            height,
            pageNumber: currentPage
        }
        setSignatures(prev => [...prev, newSignature])
        setSelectedSignatureId(newSignature.id)
    }

    const updateSignature = (id: string, updates: Partial<Signature>) => {
        setSignatures(prev => prev.map(sig => sig.id === id ? { ...sig, ...updates } : sig))
    }

    const deleteSignature = (id: string) => {
        setSignatures(prev => prev.filter(sig => sig.id !== id))
        if (selectedSignatureId === id) setSelectedSignatureId(null)
    }

    const duplicateSignature = (id: string) => {
        const sig = signatures.find(s => s.id === id)
        if (sig) {
            const newSig = {
                ...sig,
                id: `sig-${Date.now()}`,
                x: sig.x + 20,
                y: sig.y + 20,
            }
            setSignatures(prev => [...prev, newSig])
            setSelectedSignatureId(newSig.id)
        }
    }

    const applyToAllPages = (id: string) => {
        const sig = signatures.find(s => s.id === id)
        if (!sig) return

        const newSignatures = [...signatures]
        for (let i = 1; i <= pageCount; i++) {
            if (i === sig.pageNumber) continue // Skip current page (already has it)

            // Clone signature to page i
            newSignatures.push({
                ...sig,
                id: `sig-${Date.now()}-${i}`,
                pageNumber: i
            })
        }
        setSignatures(newSignatures)
        alert(`Signature copied to all ${pageCount} pages!`)
    }

    // --- Drag and Resize Logic ---
    // We'll implement a simple Draggable Box
    const DragResizeBox = ({ signature, isSelected, onSelect }: { signature: Signature, isSelected: boolean, onSelect: () => void }) => {
        const boxRef = useRef<HTMLDivElement>(null)

        const handleMouseDown = (e: React.MouseEvent) => {
            e.stopPropagation()
            onSelect()

            const startX = e.clientX
            const startY = e.clientY
            const startLeft = signature.x
            const startTop = signature.y

            const onMouseMove = (moveEvent: MouseEvent) => {
                const dx = moveEvent.clientX - startX
                const dy = moveEvent.clientY - startY

                // Constrain to page bounds
                let newX = startLeft + dx
                let newY = startTop + dy

                newX = Math.max(0, Math.min(newX, pageSize.width - signature.width))
                newY = Math.max(0, Math.min(newY, pageSize.height - signature.height))

                updateSignature(signature.id, { x: newX, y: newY })
            }

            const onMouseUp = () => {
                document.removeEventListener('mousemove', onMouseMove)
                document.removeEventListener('mouseup', onMouseUp)
            }

            document.addEventListener('mousemove', onMouseMove)
            document.addEventListener('mouseup', onMouseUp)
        }

        const handleResize = (e: React.MouseEvent, corner: string) => {
            e.stopPropagation()
            const startX = e.clientX
            const startY = e.clientY
            const startWidth = signature.width
            const startHeight = signature.height
            const startLeft = signature.x
            const startTop = signature.y

            const onMouseMove = (moveEvent: MouseEvent) => {
                const dx = moveEvent.clientX - startX
                const dy = moveEvent.clientY - startY

                let newWidth = startWidth
                let newHeight = startHeight
                let newX = startLeft
                let newY = startTop

                // Maintain aspect ratio logic could be added here if needed
                if (corner.includes('e')) newWidth = Math.max(20, startWidth + dx)
                if (corner.includes('w')) {
                    newWidth = Math.max(20, startWidth - dx)
                    newX = startLeft + dx
                }
                if (corner.includes('s')) newHeight = Math.max(20, startHeight + dy)
                if (corner.includes('n')) {
                    newHeight = Math.max(20, startHeight - dy)
                    newY = startTop + dy
                }

                updateSignature(signature.id, {
                    width: newWidth,
                    height: newHeight,
                    x: newX,
                    y: newY
                })
            }

            const onMouseUp = () => {
                document.removeEventListener('mousemove', onMouseMove)
                document.removeEventListener('mouseup', onMouseUp)
            }

            document.addEventListener('mousemove', onMouseMove)
            document.addEventListener('mouseup', onMouseUp)
        }

        return (
            <div
                ref={boxRef}
                className={`absolute group cursor-move ${isSelected ? 'z-50' : 'z-20'}`}
                style={{
                    left: signature.x,
                    top: signature.y,
                    width: signature.width,
                    height: signature.height,
                }}
                onMouseDown={handleMouseDown}
            >
                {/* Visual Border */}
                <div className={`w-full h-full border-2 ${isSelected ? 'border-primary-500 bg-primary-500/10' : 'border-transparent group-hover:border-primary-500/50'}`}>
                    <img src={signature.data} className="w-full h-full object-contain pointer-events-none" alt="Signature" />
                </div>

                {/* Controls - Only visible when selected */}
                {isSelected && (
                    <>
                        {/* Resize Handles */}
                        <div className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-primary-500 rounded-full cursor-nw-resize" onMouseDown={(e) => handleResize(e, 'nw')} />
                        <div className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-primary-500 rounded-full cursor-ne-resize" onMouseDown={(e) => handleResize(e, 'ne')} />
                        <div className="absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-primary-500 rounded-full cursor-sw-resize" onMouseDown={(e) => handleResize(e, 'sw')} />
                        <div className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-primary-500 rounded-full cursor-se-resize" onMouseDown={(e) => handleResize(e, 'se')} />

                        {/* Action buttons */}
                        <div className="absolute -top-10 left-0 right-0 flex justify-center gap-1">
                            <button
                                onClick={(e) => { e.stopPropagation(); deleteSignature(signature.id) }}
                                className="p-1.5 bg-red-500 text-white rounded shadow hover:bg-red-600" title="Delete"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                            <button
                                onClick={(e) => { e.stopPropagation(); duplicateSignature(signature.id) }}
                                className="p-1.5 bg-dark-700 text-white rounded shadow hover:bg-dark-600" title="Duplicate"
                            >
                                <Copy className="w-4 h-4" />
                            </button>
                            <button
                                onClick={(e) => { e.stopPropagation(); applyToAllPages(signature.id) }}
                                className="p-1.5 bg-indigo-500 text-white rounded shadow hover:bg-indigo-600" title="Copy to all pages"
                            >
                                <Check className="w-4 h-4" />
                            </button>
                        </div>
                    </>
                )}
            </div>
        )
    }

    const handleDownload = async () => {
        if (!pdfBytes) return
        setIsProcessing(true)
        setError('')

        try {
            const pdfDoc = await PDFDocument.load(pdfBytes)
            const pages = pdfDoc.getPages()

            // Group signatures by page
            const sigsByPage: Record<number, Signature[]> = {}
            signatures.forEach(sig => {
                if (!sigsByPage[sig.pageNumber]) sigsByPage[sig.pageNumber] = []
                sigsByPage[sig.pageNumber].push(sig)
            })

            // Process each page
            for (const [pageNumStr, sigs] of Object.entries(sigsByPage)) {
                const pageNum = parseInt(pageNumStr)
                if (pageNum > pages.length) continue

                const page = pages[pageNum - 1]
                const { width: pageWidth, height: pageHeight } = page.getSize()

                // Since we captured pageSize while rendering, we need the scale factor
                // We re-calculate scale roughly or rely on proper mapping. 
                // Best way: Map display coordinates to PDF coordinates
                // displayWidth = pageSize.width
                // scaleX = pageWidth / pageSize.width
                const scaleX = pageWidth / pageSize.width
                const scaleY = pageHeight / pageSize.height

                for (const sig of sigs) {
                    const pdfX = sig.x * scaleX
                    const pdfY = pageHeight - ((sig.y + sig.height) * scaleY)
                    const pdfWidth = sig.width * scaleX
                    const pdfHeight = sig.height * scaleY

                    const image = await pdfDoc.embedPng(sig.data)
                    page.drawImage(image, {
                        x: pdfX,
                        y: pdfY,
                        width: pdfWidth,
                        height: pdfHeight
                    })
                }
            }

            const signedPdfBytes = await pdfDoc.save()
            const blob = new Blob([signedPdfBytes], { type: 'application/pdf' })
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = file ? `signed_${file.name}` : 'signed.pdf'
            link.click()
            URL.revokeObjectURL(url)
        } catch (err) {
            console.error(err)
            setError('Failed to sign PDF')
        } finally {
            setIsProcessing(false)
        }
    }

    const handleClear = () => {
        setFile(null)
        setPdfBytes(null)
        setSignatures([])
        setPageImage('')
    }

    const currentSignatures = signatures.filter(s => s.pageNumber === currentPage)

    return (
        <div className="min-h-screen py-8" onClick={() => setSelectedSignatureId(null)}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Header */}
                <div className="mb-8">
                    <Link to="/" className="inline-flex items-center text-dark-400 hover:text-white mb-4 transition-colors">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Dashboard
                    </Link>
                    <div className="flex items-center space-x-4">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 
                          flex items-center justify-center shadow-lg shadow-indigo-500/25">
                            <PenTool className="w-7 h-7 text-white" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-white">Sign PDF</h1>
                            <p className="text-dark-400">Add signatures, text, or initials easily</p>
                        </div>
                        {file && (
                            <button
                                onClick={handleClear}
                                className="btn-secondary flex items-center space-x-2 ml-auto"
                            >
                                <X className="w-4 h-4" />
                                <span>Clear</span>
                            </button>
                        )}
                    </div>
                </div>

                {error && (
                    <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400">
                        {error}
                    </div>
                )}

                {!file ? (
                    <div {...getRootProps()} className={`dropzone min-h-[400px] ${isDragActive ? 'active' : ''}`}>
                        <input {...getInputProps()} />
                        <Upload className="w-16 h-16 text-dark-500 mb-4" />
                        <p className="text-xl text-white font-medium">Drop PDF here to sign</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                        {/* Editor Canvas */}
                        <div className="lg:col-span-3 glass rounded-2xl p-6" ref={containerRef}>
                            {/* Page Nav */}
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-dark-400 font-medium">Page {currentPage} of {pageCount}</span>
                                <div className="flex bg-dark-800 rounded-lg p-1">
                                    <button
                                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                        disabled={currentPage <= 1}
                                        className="p-2 hover:bg-dark-700 rounded disabled:opacity-50"
                                    >
                                        <ChevronLeft className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={() => setCurrentPage(p => Math.min(pageCount, p + 1))}
                                        disabled={currentPage >= pageCount}
                                        className="p-2 hover:bg-dark-700 rounded disabled:opacity-50"
                                    >
                                        <ChevronRight className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            <div className="relative overflow-hidden bg-dark-900/50 rounded-xl min-h-[500px] flex items-center justify-center">
                                {pageImage ? (
                                    <div style={{ width: pageSize.width, height: pageSize.height }} className="relative shadow-2xl">
                                        <img src={pageImage} className="w-full h-full pointer-events-none" />

                                        {/* Render signatures */}
                                        {currentSignatures.map(sig => (
                                            <DragResizeBox
                                                key={sig.id}
                                                signature={sig}
                                                isSelected={selectedSignatureId === sig.id}
                                                onSelect={() => setSelectedSignatureId(sig.id)}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <RefreshCw className="w-8 h-8 animate-spin text-primary-500" />
                                )}
                            </div>
                        </div>

                        {/* Sidebar */}
                        <div className="glass rounded-2xl p-6 h-fit space-y-6">
                            {/* Tabs */}
                            <div className="flex p-1 bg-dark-800 rounded-lg">
                                {[
                                    { id: 'draw', icon: PenTool, label: 'Draw' },
                                    { id: 'type', icon: Type, label: 'Type' },
                                    { id: 'upload', icon: ImageIcon, label: 'Upload' }
                                ].map(tab => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id as any)}
                                        className={`flex-1 flex flex-col items-center py-2 text-xs font-medium rounded-md transition-all ${activeTab === tab.id ? 'bg-primary-500 text-white shadow' : 'text-dark-400 hover:text-white'
                                            }`}
                                    >
                                        <tab.icon className="w-4 h-4 mb-1" />
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Tab Content */}
                            <div className="min-h-[200px]">
                                {activeTab === 'draw' && (
                                    <div className="space-y-4">
                                        <p className="text-sm text-dark-400 text-center">Draw your signature below</p>
                                        <div className="bg-white rounded-xl overflow-hidden border-2 border-dashed border-dark-600">
                                            <canvas
                                                ref={signatureCanvasRef}
                                                width={300}
                                                height={150}
                                                className="w-full cursor-crosshair"
                                                onMouseDown={startDrawing}
                                                onMouseMove={draw}
                                                onMouseUp={stopDrawing}
                                                onMouseLeave={stopDrawing}
                                            />
                                        </div>
                                        <div className="flex gap-2">
                                            <button onClick={clearDrawing} className="flex-1 btn-secondary text-sm py-2">Clear</button>
                                            <button onClick={addDrawingToPdf} className="flex-1 btn-primary text-sm py-2">Add to PDF</button>
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'type' && (
                                    <div className="space-y-4">
                                        <input
                                            type="text"
                                            value={textSignature}
                                            onChange={(e) => setTextSignature(e.target.value)}
                                            placeholder="Type your name..."
                                            className="input-field"
                                            maxLength={30}
                                        />

                                        <div className="grid grid-cols-1 gap-2 max-h-[200px] overflow-y-auto pr-2 custom-scrollbar">
                                            {FONTS.map(font => (
                                                <button
                                                    key={font.name}
                                                    onClick={() => setSelectedFont(font)}
                                                    className={`p-3 rounded-lg text-left text-2xl transition-all ${selectedFont.name === font.name
                                                        ? 'bg-primary-500/20 ring-1 ring-primary-500 text-white'
                                                        : 'bg-dark-800 text-dark-300 hover:bg-dark-700'
                                                        } ${font.class}`}
                                                >
                                                    {textSignature || 'Signature Preview'}
                                                </button>
                                            ))}
                                        </div>

                                        <button
                                            onClick={addTypedSignature}
                                            disabled={!textSignature}
                                            className="w-full btn-primary text-sm py-2 disabled:opacity-50"
                                        >
                                            Add Signature
                                        </button>
                                    </div>
                                )}

                                {activeTab === 'upload' && (
                                    <div className="space-y-4">
                                        {!uploadedImage ? (
                                            <div className="space-y-2">
                                                <div className="relative border-2 border-dashed border-dark-600 rounded-xl p-8 hover:border-primary-500 hover:bg-primary-500/5 transition-all text-center group">
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        onChange={handleImageUpload}
                                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                                    />
                                                    <Upload className="w-10 h-10 text-dark-400 group-hover:text-primary-500 mx-auto mb-2 transition-colors" />
                                                    <p className="text-sm text-dark-300 group-hover:text-white transition-colors">Click to upload signature</p>
                                                </div>
                                                <p className="text-xs text-dark-500 text-center">Supports JPG, PNG with transparent background</p>
                                            </div>
                                        ) : (
                                            <div className="space-y-4">
                                                <div className="relative bg-white rounded-xl p-4 border-2 border-primary-500/50">
                                                    <img
                                                        src={uploadedImage}
                                                        alt="Uploaded Signature"
                                                        className="w-full h-32 object-contain"
                                                    />
                                                    <button
                                                        onClick={clearUploadedImage}
                                                        className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-lg shadow-lg hover:bg-red-600 transition-colors"
                                                        title="Remove image"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                                <button
                                                    onClick={addUploadedSignature}
                                                    className="w-full btn-primary py-2 flex items-center justify-center space-x-2"
                                                >
                                                    <Copy className="w-4 h-4" />
                                                    <span>Add to PDF</span>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <hr className="border-dark-700" />

                            <div className="p-4 bg-primary-500/10 rounded-xl border border-primary-500/20">
                                <p className="text-xs text-primary-300 mb-2 font-semibold">Tips:</p>
                                <ul className="text-xs text-primary-200/80 space-y-1 list-disc list-inside">
                                    <li>Click a placed signature to select it</li>
                                    <li>Drag corners to resize</li>
                                    <li>Click anywhere else to "settle" it</li>
                                </ul>
                            </div>

                            <button
                                onClick={handleDownload}
                                disabled={isProcessing || signatures.length === 0}
                                className="w-full btn-primary flex items-center justify-center space-x-2 disabled:opacity-50"
                            >
                                {isProcessing ? (
                                    <RefreshCw className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Download className="w-4 h-4" />
                                )}
                                <span>Download Signed PDF</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
