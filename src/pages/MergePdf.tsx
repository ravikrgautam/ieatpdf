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
    verticalListSortingStrategy,
    useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { PDFDocument } from 'pdf-lib'
import {
    Merge,
    Upload,
    ArrowLeft,
    Download,
    X,
    RefreshCw,
    Trash2,
    GripVertical,
    FileText,
    Plus,
    AlertCircle
} from 'lucide-react'
import { Link } from 'react-router-dom'

interface FileItem {
    id: string
    file: File
    name: string
    size: string
    pageCount: number | null
}

interface SortableFileProps {
    item: FileItem
    onRemove: (id: string) => void
}

function SortableFile({ item, onRemove }: SortableFileProps) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: item.id })

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    }

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={`flex items-center space-x-4 p-4 glass rounded-xl
                ${isDragging ? 'ring-2 ring-primary-500 shadow-lg' : ''}`}
        >
            <div
                {...attributes}
                {...listeners}
                className="p-2 rounded-lg bg-dark-700 text-dark-400 cursor-grab active:cursor-grabbing hover:text-white"
            >
                <GripVertical className="w-5 h-5" />
            </div>

            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 
                    flex items-center justify-center flex-shrink-0">
                <FileText className="w-5 h-5 text-white" />
            </div>

            <div className="flex-1 min-w-0">
                <p className="text-white font-medium truncate">{item.name}</p>
                <p className="text-dark-400 text-sm">
                    {item.size}
                    {item.pageCount !== null && ` • ${item.pageCount} pages`}
                </p>
            </div>

            <button
                onClick={() => onRemove(item.id)}
                className="p-2 rounded-lg text-dark-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            >
                <X className="w-5 h-5" />
            </button>
        </div>
    )
}

function formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

export default function MergePdf() {
    const [files, setFiles] = useState<FileItem[]>([])
    const [isProcessing, setIsProcessing] = useState(false)
    const [error, setError] = useState('')

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    )

    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        const newItems: FileItem[] = []

        for (const file of acceptedFiles) {
            const arrayBuffer = await file.arrayBuffer()
            let pageCount: number | null = null

            try {
                const pdf = await PDFDocument.load(arrayBuffer)
                pageCount = pdf.getPageCount()
            } catch {
                // Could not read page count
            }

            newItems.push({
                id: `file-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                file,
                name: file.name,
                size: formatFileSize(file.size),
                pageCount,
            })
        }

        setFiles((prev) => [...prev, ...newItems])
    }, [])

    const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
        onDrop,
        accept: {
            'application/pdf': ['.pdf'],
        },
        multiple: true,
        noClick: files.length > 0,
    })

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event
        if (over && active.id !== over.id) {
            setFiles((items) => {
                const oldIndex = items.findIndex((item) => item.id === active.id)
                const newIndex = items.findIndex((item) => item.id === over.id)
                return arrayMove(items, oldIndex, newIndex)
            })
        }
    }

    const handleRemove = (id: string) => {
        setFiles((items) => items.filter((item) => item.id !== id))
    }

    const handleClear = () => {
        setFiles([])
    }

    const handleMerge = async () => {
        if (files.length < 2) {
            setError('Please add at least 2 PDF files to merge')
            return
        }

        setIsProcessing(true)
        setError('')

        try {
            const mergedPdf = await PDFDocument.create()

            for (const fileItem of files) {
                const arrayBuffer = await fileItem.file.arrayBuffer()
                const pdf = await PDFDocument.load(arrayBuffer)
                const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices())
                copiedPages.forEach((page) => mergedPdf.addPage(page))
            }

            const pdfBytes = await mergedPdf.save()
            const safeBytes = Uint8Array.from(pdfBytes as any)
            const blob = new Blob([safeBytes], { type: 'application/pdf' })
            const url = URL.createObjectURL(blob)

            const link = document.createElement('a')
            link.href = url
            link.download = 'merged_document.pdf'
            link.click()

            URL.revokeObjectURL(url)
        } catch (err) {
            console.error('Merge error:', err)
            setError('Failed to merge PDFs. Please ensure all files are valid PDFs.')
        } finally {
            setIsProcessing(false)
        }
    }

    const totalPages = files.reduce((sum, f) => sum + (f.pageCount || 0), 0)

    return (
        <div className="min-h-screen py-8">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Header */}
                <div className="mb-8">
                    <Link to="/" className="inline-flex items-center text-dark-400 hover:text-white mb-4 transition-colors">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Dashboard
                    </Link>
                    <div className="flex items-center space-x-4">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 
                          flex items-center justify-center shadow-lg shadow-blue-500/25">
                            <Merge className="w-7 h-7 text-white" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-white">Merge PDF</h1>
                            <p className="text-dark-400">Combine multiple PDFs into one document</p>
                        </div>
                    </div>
                </div>

                {/* Error */}
                {error && (
                    <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center space-x-3">
                        <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
                        <p className="text-red-400">{error}</p>
                        <button onClick={() => setError('')} className="ml-auto text-red-400 hover:text-red-300">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                {/* Drop Zone */}
                <div
                    {...getRootProps()}
                    className={`dropzone min-h-[200px] mb-6 ${isDragActive ? 'active' : ''} ${files.length > 0 ? 'cursor-default' : ''}`}
                >
                    <input {...getInputProps()} />
                    {files.length === 0 ? (
                        <>
                            <Upload className={`w-12 h-12 mb-4 ${isDragActive ? 'text-primary-400' : 'text-dark-500'}`} />
                            {isDragActive ? (
                                <p className="text-primary-400 font-medium">Drop your PDF files here...</p>
                            ) : (
                                <>
                                    <p className="text-white font-medium mb-2">Drag & drop PDF files here</p>
                                    <p className="text-dark-400 text-sm">or click to browse</p>
                                </>
                            )}
                        </>
                    ) : (
                        <>
                            <Upload className="w-8 h-8 mb-2 text-dark-500" />
                            <p className="text-dark-400 text-sm">Drop more PDFs here to add them</p>
                        </>
                    )}
                </div>

                {/* File List */}
                {files.length > 0 && (
                    <div className="glass rounded-2xl p-6 mb-6">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h2 className="text-lg font-semibold text-white">Files to Merge</h2>
                                <p className="text-dark-400 text-sm">
                                    {files.length} files • {totalPages} total pages
                                </p>
                            </div>
                            <div className="flex items-center space-x-2">
                                <button
                                    onClick={open}
                                    className="btn-secondary flex items-center space-x-2 py-2"
                                >
                                    <Plus className="w-4 h-4" />
                                    <span>Add More</span>
                                </button>
                                <button
                                    onClick={handleClear}
                                    className="btn-secondary flex items-center space-x-2 py-2 hover:bg-red-500/10 hover:text-red-400"
                                >
                                    <Trash2 className="w-4 h-4" />
                                    <span>Clear All</span>
                                </button>
                            </div>
                        </div>

                        <DndContext
                            sensors={sensors}
                            collisionDetection={closestCenter}
                            onDragEnd={handleDragEnd}
                        >
                            <SortableContext items={files} strategy={verticalListSortingStrategy}>
                                <div className="space-y-3">
                                    {files.map((item) => (
                                        <SortableFile key={item.id} item={item} onRemove={handleRemove} />
                                    ))}
                                </div>
                            </SortableContext>
                        </DndContext>
                    </div>
                )}

                {/* Merge Button */}
                {files.length > 0 && (
                    <div className="glass rounded-2xl p-4 flex items-center justify-between">
                        <div className="text-dark-400 text-sm">
                            🔒 All processing happens locally in your browser
                        </div>
                        <button
                            onClick={handleMerge}
                            disabled={isProcessing || files.length < 2}
                            className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isProcessing ? (
                                <>
                                    <RefreshCw className="w-5 h-5 animate-spin" />
                                    <span>Merging...</span>
                                </>
                            ) : (
                                <>
                                    <Download className="w-5 h-5" />
                                    <span>Merge & Download</span>
                                </>
                            )}
                        </button>
                    </div>
                )}
            </div>
        </div>
    )
}
