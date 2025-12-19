import { useState, useCallback, useRef, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument, rgb } from 'pdf-lib'
import * as pdfjsLib from 'pdfjs-dist'
import {
    Edit3,
    Upload,
    ArrowLeft,
    Download,
    RefreshCw,
    FileText,
    AlertCircle,
    X,
    ChevronLeft,
    ChevronRight,
    Square,
    Trash2,
    Undo2,
    MousePointer,
} from 'lucide-react'
import { Link } from 'react-router-dom'

// Set up PDF.js worker
// Set up PDF.js worker
// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
).toString()

interface MaskRect {
    id: string
    x: number
    y: number
    width: number
    height: number
    pageNumber: number
}

type Tool = 'select' | 'mask'

export default function EditPdf() {
    const [file, setFile] = useState<File | null>(null)
    const [pageCount, setPageCount] = useState(0)
    const [currentPage, setCurrentPage] = useState(1)
    const [pageImage, setPageImage] = useState<string>('')
    const [pageSize, setPageSize] = useState({ width: 0, height: 0 })
    const [isProcessing, setIsProcessing] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState('')
    const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null)

    // Masking state
    const [masks, setMasks] = useState<MaskRect[]>([])
    const [currentTool, setCurrentTool] = useState<Tool>('mask')
    const [isDrawing, setIsDrawing] = useState(false)
    const [drawStart, setDrawStart] = useState({ x: 0, y: 0 })
    const [currentMask, setCurrentMask] = useState<MaskRect | null>(null)
    const [selectedMask, setSelectedMask] = useState<string | null>(null)

    const canvasRef = useRef<HTMLDivElement>(null)
    const containerRef = useRef<HTMLDivElement>(null)

    // File upload
    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        const uploadedFile = acceptedFiles[0]
        if (uploadedFile) {
            setFile(uploadedFile)
            setError('')
            setMasks([])
            setIsLoading(true)
            setPageImage('')
            setCurrentPage(1)

            try {
                const arrayBuffer = await uploadedFile.arrayBuffer()
                setPdfBytes(arrayBuffer)

                // Load document to get page count
                // Use slice(0) to clone the buffer, preventing transfer/detachment
                const pdf = await pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise
                setPageCount(pdf.numPages)
            } catch (err) {
                console.error('Error loading PDF:', err)
                setError('Failed to read PDF. Please ensure the file is valid.')
                setFile(null)
            } finally {
                setIsLoading(false)
            }
        }
    }, [])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: { 'application/pdf': ['.pdf'] },
        multiple: false,
    })

    // Render current page
    useEffect(() => {
        let isActive = true

        const renderPage = async () => {
            if (!pdfBytes || currentPage < 1) return

            setIsLoading(true)
            try {
                // Use slice(0) to clone the buffer, preventing transfer/detachment
                const pdf = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise
                const page = await pdf.getPage(currentPage)

                if (!isActive) return

                // Calculate scale to fit container
                const containerWidth = containerRef.current?.clientWidth || 800
                const viewport = page.getViewport({ scale: 1 })

                // Use a slightly larger scale for better quality, but limit max width
                const targetWidth = Math.min(containerWidth - 48, 1200)
                const calcScale = targetWidth / viewport.width

                const scaledViewport = page.getViewport({ scale: calcScale })
                setPageSize({ width: scaledViewport.width, height: scaledViewport.height })

                const canvas = document.createElement('canvas')
                const context = canvas.getContext('2d')!
                canvas.height = scaledViewport.height
                canvas.width = scaledViewport.width

                await page.render({
                    canvasContext: context,
                    viewport: scaledViewport,
                }).promise

                if (isActive) {
                    setPageImage(canvas.toDataURL('image/png'))
                }
            } catch (err) {
                console.error('Error rendering page:', err)
                if (isActive) {
                    setError('Error rendering page. Please try refreshing.')
                }
            } finally {
                if (isActive) {
                    setIsLoading(false)
                }
            }
        }

        renderPage()

        return () => {
            isActive = false
        }
    }, [pdfBytes, currentPage])

    // Get position relative to canvas
    const getRelativePosition = (e: React.MouseEvent) => {
        if (!canvasRef.current) return { x: 0, y: 0 }
        const rect = canvasRef.current.getBoundingClientRect()
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
        }
    }

    // Start drawing mask
    const handleMouseDown = (e: React.MouseEvent) => {
        if (currentTool !== 'mask') return

        // Don't start drawing if clicking on an existing mask in select mode
        // (though this handler is on the container, not the mask)

        const pos = getRelativePosition(e)
        setIsDrawing(true)
        setDrawStart(pos)
        setCurrentMask({
            id: `mask-${Date.now()}`,
            x: pos.x,
            y: pos.y,
            width: 0,
            height: 0,
            pageNumber: currentPage,
        })
        setSelectedMask(null)
    }

    // Update mask while drawing
    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isDrawing || !currentMask || currentTool !== 'mask') return

        const pos = getRelativePosition(e)
        const width = pos.x - drawStart.x
        const height = pos.y - drawStart.y

        setCurrentMask({
            ...currentMask,
            x: width >= 0 ? drawStart.x : pos.x,
            y: height >= 0 ? drawStart.y : pos.y,
            width: Math.abs(width),
            height: Math.abs(height),
        })
    }

    // Finish drawing mask
    const handleMouseUp = () => {
        if (isDrawing && currentMask) {
            if (currentMask.width > 5 && currentMask.height > 5) {
                setMasks((prev) => [...prev, currentMask])
                // Switch to select mode automatically after drawing? optional
                // setCurrentTool('select')
                // setSelectedMask(currentMask.id)
            }
            setIsDrawing(false)
            setCurrentMask(null)
        }
    }

    // Select a mask
    const handleMaskClick = (e: React.MouseEvent, maskId: string) => {
        e.stopPropagation() // Prevent triggering canvas click
        if (currentTool === 'select') {
            setSelectedMask(maskId)
        }
    }

    // Delete selected mask
    const deleteSelectedMask = () => {
        if (selectedMask) {
            setMasks((prev) => prev.filter((m) => m.id !== selectedMask))
            setSelectedMask(null)
        }
    }

    // Undo last mask
    const undoLastMask = () => {
        const pageMasks = masks.filter((m) => m.pageNumber === currentPage)
        if (pageMasks.length > 0) {
            const lastMask = pageMasks[pageMasks.length - 1]
            setMasks((prev) => prev.filter((m) => m.id !== lastMask.id))
        }
    }

    // Clear all masks on current page
    const clearPageMasks = () => {
        setMasks((prev) => prev.filter((m) => m.pageNumber !== currentPage))
        setSelectedMask(null)
    }

    // Apply masks and download
    const handleDownload = async () => {
        if (!pdfBytes) return

        if (masks.length === 0) {
            const safeBuffer = pdfBytes instanceof ArrayBuffer ? pdfBytes : (pdfBytes as any)
            const blob = new Blob([safeBuffer], { type: 'application/pdf' })
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = file ? `processed_${file.name}` : 'document.pdf'
            link.click()
            URL.revokeObjectURL(url)
            return
        }

        setIsProcessing(true)
        setError('')

        try {
            const pdfDoc = await PDFDocument.load(pdfBytes)
            const pages = pdfDoc.getPages()

            // Group masks by page
            const masksByPage = masks.reduce((acc, mask) => {
                if (!acc[mask.pageNumber]) acc[mask.pageNumber] = []
                acc[mask.pageNumber].push(mask)
                return acc
            }, {} as Record<number, MaskRect[]>)

            // Apply masks to each page
            for (const [pageNum, pageMasks] of Object.entries(masksByPage)) {
                const pageIndex = parseInt(pageNum) - 1
                if (pageIndex < 0 || pageIndex >= pages.length) continue

                const page = pages[pageIndex]
                const { width: pageWidth, height: pageHeight } = page.getSize()

                // Scale factor from display to PDF coordinates
                const scaleX = pageWidth / pageSize.width
                const scaleY = pageHeight / pageSize.height

                for (const mask of pageMasks) {
                    // Convert coordinates (PDF origin is bottom-left)
                    // The visual y coordinate is from top-left, but PDF is from bottom-left
                    const pdfX = mask.x * scaleX
                    const pdfY = pageHeight - ((mask.y + mask.height) * scaleY)
                    const pdfWidth = mask.width * scaleX
                    const pdfHeight = mask.height * scaleY

                    // Draw white rectangle (mask)
                    page.drawRectangle({
                        x: pdfX,
                        y: pdfY,
                        width: pdfWidth,
                        height: pdfHeight,
                        color: rgb(1, 1, 1), // White color
                        opacity: 1,
                    })
                }
            }

            const modifiedPdfBytes = await pdfDoc.save()
            const safeBytes = Uint8Array.from(modifiedPdfBytes as any)
            const blob = new Blob([safeBytes], { type: 'application/pdf' })
            const url = URL.createObjectURL(blob)

            const link = document.createElement('a')
            link.href = url
            link.download = file ? `masked_${file.name}` : 'masked_document.pdf'
            link.click()

            URL.revokeObjectURL(url)
        } catch (err) {
            console.error('Error applying masks:', err)
            setError('Failed to apply masks. Please try again.')
        } finally {
            setIsProcessing(false)
        }
    }

    const handleClear = () => {
        setFile(null)
        setPdfBytes(null)
        setPageImage('')
        setPageCount(0)
        setMasks([])
        setSelectedMask(null)
    }

    const currentPageMasks = masks.filter((m) => m.pageNumber === currentPage)
    const totalMasks = masks.length

    return (
        <div className="min-h-screen py-8">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Header */}
                <div className="mb-8">
                    <Link
                        to="/"
                        className="inline-flex items-center text-dark-400 hover:text-white mb-4 transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Dashboard
                    </Link>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                            <div
                                className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-500 to-orange-500 
                flex items-center justify-center shadow-lg shadow-red-500/25"
                            >
                                <Edit3 className="w-7 h-7 text-white" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-bold text-white">Edit PDF</h1>
                                <p className="text-dark-400">
                                    Mask sensitive content in your PDF
                                </p>
                            </div>
                        </div>
                        {file && (
                            <button
                                onClick={handleClear}
                                className="btn-secondary flex items-center space-x-2"
                            >
                                <X className="w-4 h-4" />
                                <span>Clear</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Error */}
                {error && (
                    <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center space-x-3">
                        <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
                        <p className="text-red-400">{error}</p>
                        <button
                            onClick={() => setError('')}
                            className="ml-auto text-red-400 hover:text-red-300"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                {/* Upload */}
                {!file && !isLoading && (
                    <div
                        {...getRootProps()}
                        className={`dropzone min-h-[400px] ${isDragActive ? 'active' : ''}`}
                    >
                        <input {...getInputProps()} />
                        <Upload
                            className={`w-16 h-16 mb-4 ${isDragActive ? 'text-primary-400' : 'text-dark-500'
                                }`}
                        />
                        {isDragActive ? (
                            <p className="text-primary-400 font-medium text-lg">
                                Drop your PDF file here...
                            </p>
                        ) : (
                            <>
                                <p className="text-white font-medium text-lg mb-2">
                                    Drag & drop a PDF file here
                                </p>
                                <p className="text-dark-400">or click to browse</p>
                            </>
                        )}
                    </div>
                )}

                {/* Editor */}
                {file && (
                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                        {/* Canvas Area */}
                        <div className="lg:col-span-3 glass rounded-2xl p-6" ref={containerRef}>
                            {/* Toolbar */}
                            <div className="flex items-center justify-between mb-4 flex-wrap gap-4">
                                <div className="flex items-center space-x-2">
                                    <button
                                        onClick={() => setCurrentTool('mask')}
                                        className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-medium transition-all ${currentTool === 'mask'
                                            ? 'bg-red-500/20 text-red-400 ring-1 ring-red-500/50'
                                            : 'text-dark-400 hover:text-white hover:bg-white/5'
                                            }`}
                                    >
                                        <Square className="w-4 h-4" />
                                        <span>Draw Mask</span>
                                    </button>
                                    <button
                                        onClick={() => setCurrentTool('select')}
                                        className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-medium transition-all ${currentTool === 'select'
                                            ? 'bg-primary-500/20 text-primary-400 ring-1 ring-primary-500/50'
                                            : 'text-dark-400 hover:text-white hover:bg-white/5'
                                            }`}
                                    >
                                        <MousePointer className="w-4 h-4" />
                                        <span>Select</span>
                                    </button>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <button
                                        onClick={undoLastMask}
                                        disabled={currentPageMasks.length === 0}
                                        className="p-2 rounded-lg bg-dark-700 text-dark-400 hover:text-white disabled:opacity-50 transition-colors"
                                        title="Undo last mask"
                                    >
                                        <Undo2 className="w-5 h-5" />
                                    </button>
                                    <button
                                        onClick={deleteSelectedMask}
                                        disabled={!selectedMask}
                                        className="p-2 rounded-lg bg-dark-700 text-dark-400 hover:text-red-400 disabled:opacity-50 transition-colors"
                                        title="Delete selected mask"
                                    >
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                    <button
                                        onClick={clearPageMasks}
                                        disabled={currentPageMasks.length === 0}
                                        className="text-sm px-3 py-2 rounded-lg bg-dark-700 text-dark-400 hover:text-red-400 disabled:opacity-50 transition-colors"
                                    >
                                        Clear Page
                                    </button>
                                </div>
                            </div>

                            {/* Page navigation */}
                            <div className="flex items-center justify-center space-x-4 mb-4">
                                <button
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    disabled={currentPage <= 1}
                                    className="p-2 rounded-lg bg-dark-700 text-dark-400 hover:text-white disabled:opacity-50 transition-colors"
                                >
                                    <ChevronLeft className="w-5 h-5" />
                                </button>
                                <span className="text-white font-medium">
                                    Page {currentPage} of {pageCount}
                                    {currentPageMasks.length > 0 && (
                                        <span className="text-red-400 ml-2">
                                            ({currentPageMasks.length} masks)
                                        </span>
                                    )}
                                </span>
                                <button
                                    onClick={() => setCurrentPage((p) => Math.min(pageCount, p + 1))}
                                    disabled={currentPage >= pageCount}
                                    className="p-2 rounded-lg bg-dark-700 text-dark-400 hover:text-white disabled:opacity-50 transition-colors"
                                >
                                    <ChevronRight className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Canvas */}
                            {isLoading ? (
                                <div className="flex items-center justify-center py-20 bg-dark-900/50 rounded-xl min-h-[400px]">
                                    <RefreshCw className="w-8 h-8 text-primary-400 animate-spin" />
                                </div>
                            ) : (
                                <div
                                    className="relative mx-auto rounded-xl overflow-hidden shadow-2xl"
                                    style={{ width: pageSize.width, height: pageSize.height }}
                                >
                                    <div
                                        ref={canvasRef}
                                        className={`absolute inset-0 z-10 ${currentTool === 'mask' ? 'cursor-crosshair' : 'cursor-default'
                                            }`}
                                        onMouseDown={handleMouseDown}
                                        onMouseMove={handleMouseMove}
                                        onMouseUp={handleMouseUp}
                                        onMouseLeave={handleMouseUp}
                                    />

                                    {/* PDF Page Image */}
                                    {pageImage && (
                                        <img
                                            src={pageImage}
                                            alt={`Page ${currentPage}`}
                                            className="w-full h-full pointer-events-none"
                                            draggable={false}
                                        />
                                    )}

                                    {/* Existing masks for current page */}
                                    {currentPageMasks.map((mask) => (
                                        <div
                                            key={mask.id}
                                            className={`absolute z-20 transition-all ${currentTool === 'select' ? 'cursor-pointer hover:bg-white/90' : 'pointer-events-none'
                                                } ${selectedMask === mask.id
                                                    ? 'ring-2 ring-primary-500 ring-offset-2 ring-offset-dark-900 bg-white'
                                                    : 'bg-white'
                                                }`}
                                            style={{
                                                left: mask.x,
                                                top: mask.y,
                                                width: mask.width,
                                                height: mask.height,
                                            }}
                                            onClick={(e) => handleMaskClick(e, mask.id)}
                                        >
                                            {/* Delete button only visible when selected in select mode */}
                                            {selectedMask === mask.id && currentTool === 'select' && (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        deleteSelectedMask()
                                                    }}
                                                    className="absolute -top-3 -right-3 p-1 rounded-full bg-red-500 text-white shadow-lg transform scale-75 hover:scale-100 transition-transform"
                                                >
                                                    <X className="w-3 h-3" />
                                                </button>
                                            )}
                                        </div>
                                    ))}

                                    {/* Current drawing mask */}
                                    {currentMask && isDrawing && (
                                        <div
                                            className="absolute z-30 bg-white border-2 border-dashed border-primary-500 pointer-events-none"
                                            style={{
                                                left: currentMask.x,
                                                top: currentMask.y,
                                                width: currentMask.width,
                                                height: currentMask.height,
                                            }}
                                        />
                                    )}
                                </div>
                            )}

                            <p className="mt-4 text-center text-dark-500 text-sm">
                                {currentTool === 'mask'
                                    ? 'Click and drag to draw a white mask over content'
                                    : 'Click on a mask to select it, then delete'}
                            </p>
                        </div>

                        {/* Sidebar */}
                        <div className="glass rounded-2xl p-6 h-fit">
                            <div className="flex items-center space-x-3 mb-6">
                                <div className="p-2 rounded-lg bg-red-500/10">
                                    <FileText className="w-5 h-5 text-red-500" />
                                </div>
                                <span className="text-white font-medium truncate flex-1" title={file.name}>
                                    {file.name}
                                </span>
                            </div>

                            <div className="space-y-4 mb-6">
                                <div className="p-4 rounded-xl bg-dark-800 border border-dark-700">
                                    <p className="text-sm text-dark-400 mb-1">Total Masks</p>
                                    <p className="text-2xl font-bold text-white">{totalMasks}</p>
                                </div>
                                <div className="p-4 rounded-xl bg-dark-800 border border-dark-700">
                                    <p className="text-sm text-dark-400 mb-1">On This Page</p>
                                    <p className="text-2xl font-bold text-red-400">
                                        {currentPageMasks.length}
                                    </p>
                                </div>
                            </div>

                            <div className="p-4 rounded-xl bg-primary-500/10 border border-primary-500/20 mb-6">
                                <div className="flex gap-2">
                                    <AlertCircle className="w-5 h-5 text-primary-400 flex-shrink-0" />
                                    <p className="text-xs text-primary-300">
                                        <strong>Note:</strong> Masks will become solid white rectangles in the downloaded PDF, permanently hiding the content underneath.
                                    </p>
                                </div>
                            </div>

                            <button
                                onClick={handleDownload}
                                disabled={isProcessing}
                                className="w-full btn-primary flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed group"
                            >
                                {isProcessing ? (
                                    <>
                                        <RefreshCw className="w-5 h-5 animate-spin" />
                                        <span>Processing...</span>
                                    </>
                                ) : (
                                    <>
                                        <Download className="w-5 h-5 group-hover:scale-110 transition-transform" />
                                        <span>Download PDF</span>
                                    </>
                                )}
                            </button>

                            <div className="mt-4 flex items-center justify-center space-x-2">
                                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                                <p className="text-xs text-dark-500">
                                    Secure local processing
                                </p>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
