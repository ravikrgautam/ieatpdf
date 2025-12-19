import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    DragEndEvent,
} from '@dnd-kit/core'
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    rectSortingStrategy,
    useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { PDFDocument, RotationTypes } from 'pdf-lib'
import * as pdfjsLib from 'pdfjs-dist'
import {
    FileEdit,
    Upload,
    ArrowLeft,
    Download,
    X,
    RotateCw,
    RefreshCw,
    Trash2,
    GripVertical,
    FileText,
    AlertCircle,
    Plus,
} from 'lucide-react'
import { Link } from 'react-router-dom'

// Set up PDF.js worker
// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
).toString()

interface PageItem {
    id: string
    sourceFile: string // Which PDF this page came from
    sourceFileName: string
    originalPageNumber: number
    thumbnail: string
    rotation: number
    pdfBytes: ArrayBuffer // Store the original PDF bytes for this page
}

interface SourceFile {
    name: string
    color: string
}

interface SortablePageProps {
    page: PageItem
    onDelete: (id: string) => void
    onRotate: (id: string) => void
    sourceFiles: SourceFile[]
}

const FILE_COLORS = [
    'from-blue-500 to-cyan-500',
    'from-purple-500 to-pink-500',
    'from-orange-500 to-red-500',
    'from-green-500 to-emerald-500',
    'from-indigo-500 to-violet-500',
    'from-yellow-500 to-orange-500',
    'from-teal-500 to-cyan-500',
    'from-rose-500 to-pink-500',
]

function SortablePage({ page, onDelete, onRotate, sourceFiles }: SortablePageProps) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: page.id })

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    }

    const sourceFile = sourceFiles.find((f) => f.name === page.sourceFile)
    const colorClass = sourceFile?.color || FILE_COLORS[0]

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={`relative group bg-dark-800 rounded-xl p-3 border-2 
        ${isDragging ? 'border-primary-500 shadow-xl shadow-primary-500/20' : 'border-dark-700'} 
        transition-all duration-200 hover:border-dark-500`}
        >
            {/* Source indicator */}
            <div
                className={`absolute -top-1 -left-1 w-3 h-3 rounded-full bg-gradient-to-br ${colorClass}`}
                title={`From: ${page.sourceFileName}`}
            />

            {/* Drag Handle */}
            <div
                {...attributes}
                {...listeners}
                className="absolute top-2 left-2 p-1.5 rounded-lg bg-dark-700/80 text-dark-400 
           cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 
           transition-opacity z-10"
            >
                <GripVertical className="w-4 h-4" />
            </div>

            {/* Delete Button */}
            <button
                onClick={() => onDelete(page.id)}
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-500/80 text-white 
           opacity-0 group-hover:opacity-100 transition-opacity z-10
           hover:bg-red-500"
            >
                <X className="w-4 h-4" />
            </button>

            {/* Rotate Button */}
            <button
                onClick={() => onRotate(page.id)}
                className="absolute bottom-12 right-2 p-1.5 rounded-lg bg-dark-700/80 text-dark-400 
           opacity-0 group-hover:opacity-100 transition-opacity z-10
           hover:bg-dark-600 hover:text-white"
                title="Rotate 90°"
            >
                <RotateCw className="w-4 h-4" />
            </button>

            {/* Thumbnail */}
            <div
                className="aspect-[8.5/11] bg-white rounded-lg overflow-hidden shadow-inner mb-2"
                style={{ transform: `rotate(${page.rotation}deg)` }}
            >
                {page.thumbnail ? (
                    <img
                        src={page.thumbnail}
                        alt={`Page ${page.originalPageNumber}`}
                        className="w-full h-full object-contain"
                        draggable={false}
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-dark-400">
                        <FileText className="w-8 h-8" />
                    </div>
                )}
            </div>

            {/* Page Info */}
            <div className="text-center">
                <span className="text-xs font-medium text-dark-400">
                    P{page.originalPageNumber}
                </span>
                <span className="text-xs text-dark-500 block truncate" title={page.sourceFileName}>
                    {page.sourceFileName.length > 12
                        ? page.sourceFileName.substring(0, 12) + '...'
                        : page.sourceFileName}
                </span>
            </div>
        </div>
    )
}

export default function ManagePdf() {
    const [pages, setPages] = useState<PageItem[]>([])
    const [sourceFiles, setSourceFiles] = useState<SourceFile[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const [isProcessing, setIsProcessing] = useState(false)
    const [error, setError] = useState<string>('')

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    )

    // Generate thumbnails from PDF and add to pages
    const addPdfPages = async (file: File, pdfBytes: ArrayBuffer) => {
        try {
            // Use slice(0) to clone the buffer, preventing transfer/detachment
            const pdf = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise
            const fileId = `${file.name}-${Date.now()}`
            const colorIndex = sourceFiles.length % FILE_COLORS.length

            // Add to source files
            setSourceFiles((prev) => [
                ...prev,
                { name: fileId, color: FILE_COLORS[colorIndex] },
            ])

            const newPages: PageItem[] = []

            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i)
                const scale = 0.5
                const viewport = page.getViewport({ scale })

                const canvas = document.createElement('canvas')
                const context = canvas.getContext('2d')!
                canvas.height = viewport.height
                canvas.width = viewport.width

                await page.render({
                    canvasContext: context,
                    viewport: viewport,
                }).promise

                newPages.push({
                    id: `${fileId}-page-${i}`,
                    sourceFile: fileId,
                    sourceFileName: file.name,
                    originalPageNumber: i,
                    thumbnail: canvas.toDataURL('image/jpeg', 0.7),
                    rotation: 0,
                    pdfBytes: pdfBytes,
                })
            }

            setPages((prev) => [...prev, ...newPages])
        } catch (err) {
            console.error('Error generating thumbnails:', err)
            throw err
        }
    }

    // Handle file upload
    const onDrop = useCallback(
        async (acceptedFiles: File[]) => {
            setIsLoading(true)
            setError('')

            try {
                for (const file of acceptedFiles) {
                    const arrayBuffer = await file.arrayBuffer()
                    await addPdfPages(file, arrayBuffer)
                }
            } catch (err) {
                setError('Failed to load one or more PDFs. Please ensure the files are valid.')
            } finally {
                setIsLoading(false)
            }
        },
        [sourceFiles]
    )

    const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
        onDrop,
        accept: {
            'application/pdf': ['.pdf'],
        },
        multiple: true,
        noClick: pages.length > 0,
    })

    // Handle drag end
    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event

        if (over && active.id !== over.id) {
            setPages((items) => {
                const oldIndex = items.findIndex((item) => item.id === active.id)
                const newIndex = items.findIndex((item) => item.id === over.id)
                return arrayMove(items, oldIndex, newIndex)
            })
        }
    }

    // Delete page
    const handleDelete = (id: string) => {
        setPages((items) => items.filter((item) => item.id !== id))
    }

    // Rotate page
    const handleRotate = (id: string) => {
        setPages((items) =>
            items.map((item) =>
                item.id === id ? { ...item, rotation: (item.rotation + 90) % 360 } : item
            )
        )
    }

    // Clear all
    const handleClear = () => {
        setPages([])
        setSourceFiles([])
    }

    // Build and download the combined PDF
    const handleApplyAndDownload = async () => {
        if (pages.length === 0) return

        setIsProcessing(true)
        try {
            const newDoc = await PDFDocument.create()

            // Group pages by source PDF to avoid loading same PDF multiple times
            const pdfCache = new Map<ArrayBuffer, Awaited<ReturnType<typeof PDFDocument.load>>>()

            for (const page of pages) {
                // Load source PDF (from cache if available)
                let srcDoc = pdfCache.get(page.pdfBytes)
                if (!srcDoc) {
                    srcDoc = await PDFDocument.load(page.pdfBytes)
                    pdfCache.set(page.pdfBytes, srcDoc)
                }

                // Copy the page
                const [copiedPage] = await newDoc.copyPages(srcDoc, [page.originalPageNumber - 1])

                // Apply rotation
                if (page.rotation !== 0) {
                    const currentRotation = copiedPage.getRotation().angle
                    copiedPage.setRotation({ angle: currentRotation + page.rotation, type: RotationTypes.Degrees })
                }

                newDoc.addPage(copiedPage)
            }

            const pdfBytes = await newDoc.save()
            const safeBytes = Uint8Array.from(pdfBytes as any)
            const blob = new Blob([safeBytes], { type: 'application/pdf' })
            const url = URL.createObjectURL(blob)

            const link = document.createElement('a')
            link.href = url
            link.download = `combined_${pages.length}_pages.pdf`
            link.click()

            URL.revokeObjectURL(url)
        } catch (err) {
            console.error('Error processing PDF:', err)
            setError('Failed to process PDF. Please try again.')
        } finally {
            setIsProcessing(false)
        }
    }

    // Get unique source file count
    const uniqueFiles = new Set(pages.map((p) => p.sourceFile)).size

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
                                className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-red-500 
                flex items-center justify-center shadow-lg shadow-orange-500/25"
                            >
                                <FileEdit className="w-7 h-7 text-white" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-bold text-white">Manage PDF</h1>
                                <p className="text-dark-400">
                                    Upload multiple PDFs, drag pages anywhere, delete, rotate
                                </p>
                            </div>
                        </div>
                        {pages.length > 0 && (
                            <div className="flex items-center space-x-3">
                                <button
                                    onClick={open}
                                    className="btn-secondary flex items-center space-x-2"
                                >
                                    <Plus className="w-4 h-4" />
                                    <span>Add PDF</span>
                                </button>
                                <button
                                    onClick={handleClear}
                                    className="btn-secondary flex items-center space-x-2 hover:bg-red-500/10 hover:text-red-400"
                                >
                                    <Trash2 className="w-4 h-4" />
                                    <span>Clear All</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Error Message */}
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

                {/* Upload Zone */}
                {pages.length === 0 && !isLoading && (
                    <div
                        {...getRootProps()}
                        className={`dropzone min-h-[400px] mb-6 ${isDragActive ? 'active' : ''}`}
                    >
                        <input {...getInputProps()} />
                        <Upload
                            className={`w-16 h-16 mb-4 ${isDragActive ? 'text-primary-400' : 'text-dark-500'
                                }`}
                        />
                        {isDragActive ? (
                            <p className="text-primary-400 font-medium text-lg">
                                Drop your PDF files here...
                            </p>
                        ) : (
                            <>
                                <p className="text-white font-medium text-lg mb-2">
                                    Drag & drop PDF files here
                                </p>
                                <p className="text-dark-400">
                                    Upload multiple PDFs to combine and rearrange pages
                                </p>
                            </>
                        )}
                    </div>
                )}

                {/* Drop zone for adding more files when pages exist */}
                {pages.length > 0 && (
                    <div
                        {...getRootProps()}
                        className={`mb-6 p-4 rounded-xl border-2 border-dashed transition-all ${isDragActive
                            ? 'border-primary-500 bg-primary-500/10'
                            : 'border-dark-700 hover:border-dark-600'
                            }`}
                    >
                        <input {...getInputProps()} />
                        <p className="text-dark-400 text-sm text-center">
                            {isDragActive ? (
                                <span className="text-primary-400">Drop to add more PDFs...</span>
                            ) : (
                                'Drop more PDF files here to add them'
                            )}
                        </p>
                    </div>
                )}

                {/* Loading State */}
                {isLoading && (
                    <div className="flex flex-col items-center justify-center py-20">
                        <RefreshCw className="w-12 h-12 text-primary-400 animate-spin mb-4" />
                        <p className="text-white font-medium">Loading PDF pages...</p>
                        <p className="text-dark-400 text-sm">Generating thumbnails</p>
                    </div>
                )}

                {/* Pages Grid */}
                {pages.length > 0 && !isLoading && (
                    <>
                        {/* Legend */}
                        {uniqueFiles > 1 && (
                            <div className="glass rounded-2xl p-4 mb-4">
                                <p className="text-dark-400 text-sm mb-2">Source files:</p>
                                <div className="flex flex-wrap gap-3">
                                    {sourceFiles.map((file) => {
                                        const pageCount = pages.filter(
                                            (p) => p.sourceFile === file.name
                                        ).length
                                        if (pageCount === 0) return null
                                        const fileName = pages.find(
                                            (p) => p.sourceFile === file.name
                                        )?.sourceFileName
                                        return (
                                            <div
                                                key={file.name}
                                                className="flex items-center space-x-2 text-sm"
                                            >
                                                <div
                                                    className={`w-3 h-3 rounded-full bg-gradient-to-br ${file.color}`}
                                                />
                                                <span className="text-dark-300">{fileName}</span>
                                                <span className="text-dark-500">({pageCount} pages)</span>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        <div className="glass rounded-2xl p-6 mb-6">
                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center space-x-3">
                                    <FileText className="w-5 h-5 text-primary-400" />
                                    <span className="text-white font-medium">
                                        {pages.length} pages from {uniqueFiles} file
                                        {uniqueFiles > 1 ? 's' : ''}
                                    </span>
                                </div>
                                <p className="text-dark-500 text-sm">Drag pages to reorder</p>
                            </div>

                            <DndContext
                                sensors={sensors}
                                collisionDetection={closestCenter}
                                onDragEnd={handleDragEnd}
                            >
                                <SortableContext items={pages} strategy={rectSortingStrategy}>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                                        {pages.map((page) => (
                                            <SortablePage
                                                key={page.id}
                                                page={page}
                                                onDelete={handleDelete}
                                                onRotate={handleRotate}
                                                sourceFiles={sourceFiles}
                                            />
                                        ))}
                                    </div>
                                </SortableContext>
                            </DndContext>
                        </div>

                        {/* Action Bar */}
                        <div className="glass rounded-2xl p-4 flex items-center justify-between">
                            <div className="text-dark-400 text-sm">
                                🔒 All processing happens locally in your browser
                            </div>
                            <button
                                onClick={handleApplyAndDownload}
                                disabled={isProcessing || pages.length === 0}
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
                                        <span>Download Combined PDF</span>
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
