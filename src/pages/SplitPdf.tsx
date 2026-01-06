import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument } from 'pdf-lib'
import * as pdfjsLib from 'pdfjs-dist'
import {
    Scissors,
    Upload,
    ArrowLeft,
    Download,
    RefreshCw,
    FileText,
    AlertCircle,
    X,
    Check
} from 'lucide-react'
import { Link } from 'react-router-dom'

// Set up PDF.js worker
// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
).toString()

interface PageThumbnail {
    pageNumber: number
    thumbnail: string
    selected: boolean
}

export default function SplitPdf() {
    const [file, setFile] = useState<File | null>(null)
    const [pages, setPages] = useState<PageThumbnail[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const [isProcessing, setIsProcessing] = useState(false)
    const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null)
    const [error, setError] = useState('')

    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        const uploadedFile = acceptedFiles[0]
        if (uploadedFile) {
            setFile(uploadedFile)
            setError('')
            setIsLoading(true)

            try {
                const arrayBuffer = await uploadedFile.arrayBuffer()
                setPdfBytes(arrayBuffer)

                // Generate thumbnails
                // Use slice(0) to clone the buffer, preventing transfer/detachment
                const pdf = await pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise
                const thumbnails: PageThumbnail[] = []

                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i)
                    const scale = 0.3
                    const viewport = page.getViewport({ scale })

                    const canvas = document.createElement('canvas')
                    const context = canvas.getContext('2d')!
                    canvas.height = viewport.height
                    canvas.width = viewport.width

                    await page.render({
                        canvasContext: context,
                        viewport: viewport,
                    }).promise

                    thumbnails.push({
                        pageNumber: i,
                        thumbnail: canvas.toDataURL('image/jpeg', 0.6),
                        selected: true, // Select all by default
                    })
                }

                setPages(thumbnails)
            } catch (err) {
                console.error('Error loading PDF:', err)
                setError('Failed to load PDF. Please ensure the file is valid.')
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

    // Toggle page selection
    const togglePage = (pageNumber: number) => {
        setPages((prev) =>
            prev.map((p) =>
                p.pageNumber === pageNumber ? { ...p, selected: !p.selected } : p
            )
        )
    }

    // Select all pages
    const selectAll = () => {
        setPages((prev) => prev.map((p) => ({ ...p, selected: true })))
    }

    // Deselect all pages
    const deselectAll = () => {
        setPages((prev) => prev.map((p) => ({ ...p, selected: false })))
    }

    // Select range
    const selectRange = (start: number, end: number) => {
        setPages((prev) =>
            prev.map((p) => ({
                ...p,
                selected: p.pageNumber >= start && p.pageNumber <= end,
            }))
        )
    }

    // Extract selected pages
    const handleExtract = async () => {
        if (!pdfBytes) return

        const selectedPages = pages.filter((p) => p.selected)
        if (selectedPages.length === 0) {
            setError('Please select at least one page to extract')
            return
        }

        setIsProcessing(true)
        setError('')

        try {
            const srcDoc = await PDFDocument.load(pdfBytes)
            const newDoc = await PDFDocument.create()

            const indices = selectedPages.map((p) => p.pageNumber - 1)
            const copiedPages = await newDoc.copyPages(srcDoc, indices)
            copiedPages.forEach((page) => newDoc.addPage(page))

            const newPdfBytes = await newDoc.save()
            const safeBytes = Uint8Array.from(newPdfBytes as any)
            const blob = new Blob([safeBytes], { type: 'application/pdf' })
            const url = URL.createObjectURL(blob)

            const link = document.createElement('a')
            link.href = url
            link.download = file
                ? `extracted_${selectedPages.length}_pages_${file.name}`
                : 'extracted_pages.pdf'
            link.click()

            URL.revokeObjectURL(url)
        } catch (err) {
            console.error('Extract error:', err)
            setError('Failed to extract pages. Please try again.')
        } finally {
            setIsProcessing(false)
        }
    }

    const handleClear = () => {
        setFile(null)
        setPages([])
        setPdfBytes(null)
    }

    const selectedCount = pages.filter((p) => p.selected).length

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
                                className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 
                          flex items-center justify-center shadow-lg shadow-purple-500/25"
                            >
                                <Scissors className="w-7 h-7 text-white" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-bold text-white">Split PDF</h1>
                                <p className="text-dark-400">
                                    Select pages visually to extract into a new PDF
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
                        <button title='button'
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

                {/* Loading */}
                {isLoading && (
                    <div className="flex flex-col items-center justify-center py-20">
                        <RefreshCw className="w-12 h-12 text-primary-400 animate-spin mb-4" />
                        <p className="text-white font-medium">Loading PDF pages...</p>
                        <p className="text-dark-400 text-sm">Generating previews</p>
                    </div>
                )}

                {/* Page Grid */}
                {pages.length > 0 && !isLoading && (
                    <>
                        {/* Controls */}
                        <div className="glass rounded-2xl p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center space-x-3">
                                <FileText className="w-5 h-5 text-primary-400" />
                                <span className="text-white font-medium">{file?.name}</span>
                                <span className="text-dark-400 text-sm">
                                    • {pages.length} pages
                                </span>
                            </div>
                            <div className="flex items-center space-x-3">
                                <span className="text-dark-400 text-sm">
                                    {selectedCount} selected
                                </span>
                                <button
                                    onClick={selectAll}
                                    className="text-sm px-3 py-1.5 rounded-lg bg-dark-700 text-dark-300 hover:text-white hover:bg-dark-600 transition-colors"
                                >
                                    Select All
                                </button>
                                <button
                                    onClick={deselectAll}
                                    className="text-sm px-3 py-1.5 rounded-lg bg-dark-700 text-dark-300 hover:text-white hover:bg-dark-600 transition-colors"
                                >
                                    Deselect All
                                </button>
                            </div>
                        </div>

                        {/* Quick Range Selector */}
                        <div className="glass rounded-2xl p-4 mb-6">
                            <p className="text-dark-400 text-sm mb-3">Quick select range:</p>
                            <div className="flex flex-wrap gap-2">
                                <button
                                    onClick={() => selectRange(1, Math.ceil(pages.length / 2))}
                                    className="text-sm px-3 py-1.5 rounded-lg bg-dark-700 text-dark-300 hover:text-white hover:bg-primary-500/20 hover:text-primary-400 transition-colors"
                                >
                                    First Half
                                </button>
                                <button
                                    onClick={() =>
                                        selectRange(Math.ceil(pages.length / 2) + 1, pages.length)
                                    }
                                    className="text-sm px-3 py-1.5 rounded-lg bg-dark-700 text-dark-300 hover:text-white hover:bg-primary-500/20 hover:text-primary-400 transition-colors"
                                >
                                    Second Half
                                </button>
                                <button
                                    onClick={() =>
                                        setPages((prev) =>
                                            prev.map((p) => ({
                                                ...p,
                                                selected: p.pageNumber % 2 === 1,
                                            }))
                                        )
                                    }
                                    className="text-sm px-3 py-1.5 rounded-lg bg-dark-700 text-dark-300 hover:text-white hover:bg-primary-500/20 hover:text-primary-400 transition-colors"
                                >
                                    Odd Pages
                                </button>
                                <button
                                    onClick={() =>
                                        setPages((prev) =>
                                            prev.map((p) => ({
                                                ...p,
                                                selected: p.pageNumber % 2 === 0,
                                            }))
                                        )
                                    }
                                    className="text-sm px-3 py-1.5 rounded-lg bg-dark-700 text-dark-300 hover:text-white hover:bg-primary-500/20 hover:text-primary-400 transition-colors"
                                >
                                    Even Pages
                                </button>
                            </div>
                        </div>

                        {/* Thumbnails Grid */}
                        <div className="glass rounded-2xl p-6 mb-6">
                            <p className="text-dark-400 text-sm mb-4">
                                Click on pages to select/deselect them
                            </p>
                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-4">
                                {pages.map((page) => (
                                    <div
                                        key={page.pageNumber}
                                        onClick={() => togglePage(page.pageNumber)}
                                        className={`relative cursor-pointer rounded-xl overflow-hidden border-2 transition-all duration-200 
                      ${page.selected
                                                ? 'border-primary-500 ring-2 ring-primary-500/30 scale-105'
                                                : 'border-dark-600 opacity-50 hover:opacity-75 hover:border-dark-500'
                                            }`}
                                    >
                                        {/* Selection indicator */}
                                        {page.selected && (
                                            <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-primary-500 flex items-center justify-center z-10">
                                                <Check className="w-4 h-4 text-white" />
                                            </div>
                                        )}

                                        {/* Thumbnail */}
                                        <div className="aspect-[8.5/11] bg-white">
                                            <img
                                                src={page.thumbnail}
                                                alt={`Page ${page.pageNumber}`}
                                                className="w-full h-full object-contain"
                                                draggable={false}
                                            />
                                        </div>

                                        {/* Page Number */}
                                        <div
                                            className={`text-center py-1.5 text-xs font-medium 
                      ${page.selected ? 'bg-primary-500/20 text-primary-400' : 'bg-dark-800 text-dark-400'}`}
                                        >
                                            Page {page.pageNumber}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Action Bar */}
                        <div className="glass rounded-2xl p-4 flex items-center justify-between">
                            <div className="text-dark-400 text-sm">
                                🔒 All processing happens locally in your browser
                            </div>
                            <button
                                onClick={handleExtract}
                                disabled={isProcessing || selectedCount === 0}
                                className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isProcessing ? (
                                    <>
                                        <RefreshCw className="w-5 h-5 animate-spin" />
                                        <span>Processing...</span>
                                    </>
                                ) : (
                                    <>
                                        <Download className="w-5 h-5" />
                                        <span>Extract {selectedCount} Pages</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}
