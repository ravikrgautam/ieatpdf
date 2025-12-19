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
import { PDFDocument } from 'pdf-lib'
import {
    Image as ImageIcon,
    Upload,
    ArrowLeft,
    Download,
    X,
    RefreshCw,
    Trash2,
    GripVertical,
    Plus,
    AlertCircle
} from 'lucide-react'
import { Link } from 'react-router-dom'

interface ImageItem {
    id: string
    file: File
    preview: string
    name: string
}

interface SortableImageProps {
    item: ImageItem
    onRemove: (id: string) => void
}

function SortableImage({ item, onRemove }: SortableImageProps) {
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
            className={`relative group bg-dark-800 rounded-xl p-2 border-2 
                ${isDragging ? 'border-primary-500 shadow-xl' : 'border-dark-700'}`}
        >
            <div
                {...attributes}
                {...listeners}
                className="absolute top-2 left-2 p-1.5 rounded-lg bg-dark-900/80 text-dark-400 
                   cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 
                   transition-opacity z-10"
            >
                <GripVertical className="w-4 h-4" />
            </div>

            <button
                onClick={() => onRemove(item.id)}
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-500/80 text-white 
                   opacity-0 group-hover:opacity-100 transition-opacity z-10
                   hover:bg-red-500"
            >
                <X className="w-4 h-4" />
            </button>

            <div className="aspect-[4/3] rounded-lg overflow-hidden bg-dark-900">
                <img
                    src={item.preview}
                    alt={item.name}
                    className="w-full h-full object-cover"
                    draggable={false}
                />
            </div>
            <p className="text-xs text-dark-400 text-center mt-2 truncate px-1">{item.name}</p>
        </div>
    )
}

export default function JpgToPdf() {
    const [images, setImages] = useState<ImageItem[]>([])
    const [isProcessing, setIsProcessing] = useState(false)
    const [error, setError] = useState('')

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    )

    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        const newItems: ImageItem[] = acceptedFiles.map((file) => ({
            id: `img-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            file,
            preview: URL.createObjectURL(file),
            name: file.name,
        }))
        setImages((prev) => [...prev, ...newItems])
    }, [])

    const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
        onDrop,
        accept: {
            'image/jpeg': ['.jpg', '.jpeg'],
            'image/png': ['.png'],
            'image/webp': ['.webp'],
            'image/gif': ['.gif'],
        },
        multiple: true,
        noClick: images.length > 0,
    })

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event
        if (over && active.id !== over.id) {
            setImages((items) => {
                const oldIndex = items.findIndex((item) => item.id === active.id)
                const newIndex = items.findIndex((item) => item.id === over.id)
                return arrayMove(items, oldIndex, newIndex)
            })
        }
    }

    const handleRemove = (id: string) => {
        setImages((items) => {
            const item = items.find((i) => i.id === id)
            if (item) URL.revokeObjectURL(item.preview)
            return items.filter((i) => i.id !== id)
        })
    }

    const handleClear = () => {
        images.forEach((item) => URL.revokeObjectURL(item.preview))
        setImages([])
    }

    const handleConvert = async () => {
        if (images.length === 0) return

        setIsProcessing(true)
        setError('')

        try {
            const pdfDoc = await PDFDocument.create()

            for (const imageItem of images) {
                const arrayBuffer = await imageItem.file.arrayBuffer()
                const bytes = new Uint8Array(arrayBuffer)

                let image
                const type = imageItem.file.type

                if (type === 'image/png') {
                    image = await pdfDoc.embedPng(bytes)
                } else if (type === 'image/jpeg' || type === 'image/jpg') {
                    image = await pdfDoc.embedJpg(bytes)
                } else {
                    // For other formats, convert to PNG via canvas
                    const canvas = document.createElement('canvas')
                    const ctx = canvas.getContext('2d')!
                    const img = new window.Image()
                    img.src = imageItem.preview

                    await new Promise((resolve) => {
                        img.onload = resolve
                    })

                    canvas.width = img.width
                    canvas.height = img.height
                    ctx.drawImage(img, 0, 0)

                    const pngBlob = await new Promise<Blob>((resolve) => {
                        canvas.toBlob((blob) => resolve(blob!), 'image/png')
                    })
                    const pngBuffer = await pngBlob.arrayBuffer()
                    image = await pdfDoc.embedPng(new Uint8Array(pngBuffer))
                }

                const page = pdfDoc.addPage([image.width, image.height])
                page.drawImage(image, {
                    x: 0,
                    y: 0,
                    width: image.width,
                    height: image.height,
                })
            }

            const pdfBytes = await pdfDoc.save()
            const safeBytes = Uint8Array.from(pdfBytes as any)
            const blob = new Blob([safeBytes], { type: 'application/pdf' })
            const url = URL.createObjectURL(blob)

            const link = document.createElement('a')
            link.href = url
            link.download = 'images_to_pdf.pdf'
            link.click()

            URL.revokeObjectURL(url)
        } catch (err) {
            console.error('Conversion error:', err)
            setError('Failed to convert images. Please try again.')
        } finally {
            setIsProcessing(false)
        }
    }

    return (
        <div className="min-h-screen py-8">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Header */}
                <div className="mb-8">
                    <Link to="/" className="inline-flex items-center text-dark-400 hover:text-white mb-4 transition-colors">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Dashboard
                    </Link>
                    <div className="flex items-center space-x-4">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 
                          flex items-center justify-center shadow-lg shadow-pink-500/25">
                            <ImageIcon className="w-7 h-7 text-white" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-white">JPG to PDF</h1>
                            <p className="text-dark-400">Convert images to PDF document</p>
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
                    className={`dropzone min-h-[200px] mb-6 ${isDragActive ? 'active' : ''} ${images.length > 0 ? 'cursor-default' : ''}`}
                >
                    <input {...getInputProps()} />
                    {images.length === 0 ? (
                        <>
                            <Upload className={`w-12 h-12 mb-4 ${isDragActive ? 'text-primary-400' : 'text-dark-500'}`} />
                            {isDragActive ? (
                                <p className="text-primary-400 font-medium">Drop your images here...</p>
                            ) : (
                                <>
                                    <p className="text-white font-medium mb-2">Drag & drop images here</p>
                                    <p className="text-dark-400 text-sm">Supports JPG, PNG, WebP, GIF</p>
                                </>
                            )}
                        </>
                    ) : (
                        <>
                            <Upload className="w-8 h-8 mb-2 text-dark-500" />
                            <p className="text-dark-400 text-sm">Drop more images to add them</p>
                        </>
                    )}
                </div>

                {/* Images Grid */}
                {images.length > 0 && (
                    <>
                        <div className="glass rounded-2xl p-6 mb-6">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h2 className="text-lg font-semibold text-white">Images</h2>
                                    <p className="text-dark-400 text-sm">{images.length} images • Drag to reorder</p>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <button onClick={open} className="btn-secondary flex items-center space-x-2 py-2">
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

                            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                                <SortableContext items={images} strategy={rectSortingStrategy}>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                                        {images.map((item) => (
                                            <SortableImage key={item.id} item={item} onRemove={handleRemove} />
                                        ))}
                                    </div>
                                </SortableContext>
                            </DndContext>
                        </div>

                        {/* Action */}
                        <div className="glass rounded-2xl p-4 flex items-center justify-between">
                            <div className="text-dark-400 text-sm">
                                🔒 All processing happens locally in your browser
                            </div>
                            <button
                                onClick={handleConvert}
                                disabled={isProcessing}
                                className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isProcessing ? (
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
                    </>
                )}
            </div>
        </div>
    )
}
