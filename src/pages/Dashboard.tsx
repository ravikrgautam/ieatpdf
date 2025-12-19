import { Link } from 'react-router-dom'
import {
    Merge,
    Scissors,
    FileEdit,
    FileCode,
    Image,
    PenTool,
    Edit3,
    ArrowRight,
    Shield,
    Zap,
    Lock,
    FileX,
    FileSpreadsheet,
    FileOutput,
    LucideIcon
} from 'lucide-react'

interface Tool {
    name: string
    description: string
    path: string
    icon: LucideIcon
    gradient: string
    available: boolean
}

const activeTools: Tool[] = [
    {
        name: 'Merge PDF',
        description: 'Combine multiple PDFs into one document',
        path: '/merge-pdf',
        icon: Merge,
        gradient: 'from-blue-500 to-cyan-500',
        available: true,
    },
    {
        name: 'Split PDF',
        description: 'Extract pages or split into multiple files',
        path: '/split-pdf',
        icon: Scissors,
        gradient: 'from-purple-500 to-pink-500',
        available: true,
    },
    {
        name: 'Manage PDF',
        description: 'Reorder, rotate, and delete pages visually',
        path: '/manage-pdf',
        icon: FileEdit,
        gradient: 'from-orange-500 to-red-500',
        available: true,
    },
    {
        name: 'Edit PDF',
        description: 'Mask and redact sensitive content',
        path: '/edit-pdf',
        icon: Edit3,
        gradient: 'from-red-500 to-orange-500',
        available: true,
    },
    {
        name: 'HTML to PDF',
        description: 'Convert HTML code to PDF with live preview',
        path: '/html-to-pdf',
        icon: FileCode,
        gradient: 'from-green-500 to-emerald-500',
        available: true,
    },
    {
        name: 'JPG to PDF',
        description: 'Convert images to PDF documents',
        path: '/jpg-to-pdf',
        icon: Image,
        gradient: 'from-pink-500 to-rose-500',
        available: true,
    },
    {
        name: 'Sign PDF',
        description: 'Add your signature to any PDF document',
        path: '/sign-pdf',
        icon: PenTool,
        gradient: 'from-indigo-500 to-violet-500',
        available: true,
    },
]

const comingSoonTools: Tool[] = [
    {
        name: 'PDF to DOCX',
        description: 'Requires advanced server processing',
        path: '#',
        icon: FileX,
        gradient: 'from-gray-500 to-gray-600',
        available: false,
    },
    {
        name: 'PDF to Excel',
        description: 'Requires advanced server processing',
        path: '#',
        icon: FileSpreadsheet,
        gradient: 'from-gray-500 to-gray-600',
        available: false,
    },
    {
        name: 'HTML to DOCX',
        description: 'Requires advanced server processing',
        path: '#',
        icon: FileOutput,
        gradient: 'from-gray-500 to-gray-600',
        available: false,
    },
]

const features = [
    {
        icon: Shield,
        title: '100% Private',
        description: 'Files never leave your device. All processing happens in your browser.',
    },
    {
        icon: Zap,
        title: 'Lightning Fast',
        description: 'No upload delays. Process files instantly on your machine.',
    },
    {
        icon: Lock,
        title: 'No Sign-up',
        description: 'Start using immediately. No accounts, no tracking, no hassle.',
    },
]

export default function Dashboard() {
    return (
        <div className="min-h-screen">
            {/* Hero Section */}
            <section className="relative overflow-hidden py-20 lg:py-32">
                {/* Background decorations */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                    <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary-500/20 rounded-full blur-3xl animate-pulse-slow" />
                    <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-accent-500/20 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: '2s' }} />
                </div>

                <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-4xl mx-auto">
                        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight mb-6">
                            <span className="text-white">Your </span>
                            <span className="gradient-text">Privacy-First</span>
                            <span className="text-white"> PDF Toolkit</span>
                        </h1>
                        <p className="text-lg sm:text-xl text-dark-300 mb-8 max-w-2xl mx-auto">
                            Powerful PDF tools that run entirely in your browser.
                            No uploads, no servers, no data collection. Your files stay on your device.
                        </p>
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                            <Link to="/merge-pdf" className="btn-primary flex items-center space-x-2">
                                <span>Get Started</span>
                                <ArrowRight className="w-5 h-5" />
                            </Link>
                            <a href="#tools" className="btn-secondary">
                                Explore Tools
                            </a>
                        </div>
                    </div>

                    {/* Feature badges */}
                    <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
                        {features.map((feature, index) => (
                            <div
                                key={feature.title}
                                className="glass rounded-2xl p-6 text-center animate-fade-in"
                                style={{ animationDelay: `${index * 0.1}s` }}
                            >
                                <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-gradient-to-br from-primary-500/20 to-accent-500/20 
                              flex items-center justify-center">
                                    <feature.icon className="w-6 h-6 text-primary-400" />
                                </div>
                                <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
                                <p className="text-sm text-dark-400">{feature.description}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Tools Section */}
            <section id="tools" className="py-20">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-12">
                        <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
                            All-in-One PDF Tools
                        </h2>
                        <p className="text-dark-400 max-w-2xl mx-auto">
                            Everything you need to work with PDFs, powered by cutting-edge browser technology.
                        </p>
                    </div>

                    {/* Active Tools Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                        {activeTools.map((tool, index) => (
                            <Link
                                key={tool.name}
                                to={tool.path}
                                className="card-tool group animate-fade-in"
                                style={{ animationDelay: `${index * 0.05}s` }}
                            >
                                <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${tool.gradient} 
                              flex items-center justify-center mb-4 shadow-lg
                              group-hover:scale-110 transition-transform duration-300`}>
                                    <tool.icon className="w-7 h-7 text-white" />
                                </div>
                                <h3 className="text-xl font-semibold text-white mb-2 group-hover:text-primary-400 transition-colors">
                                    {tool.name}
                                </h3>
                                <p className="text-dark-400 text-sm">{tool.description}</p>
                                <div className="mt-4 flex items-center text-primary-400 text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                                    <span>Use Tool</span>
                                    <ArrowRight className="w-4 h-4 ml-2" />
                                </div>
                            </Link>
                        ))}
                    </div>

                    {/* Coming Soon Section */}
                    <div className="mt-16">
                        <h3 className="text-xl font-semibold text-dark-400 mb-6 text-center">
                            Coming Soon
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl mx-auto">
                            {comingSoonTools.map((tool) => (
                                <div
                                    key={tool.name}
                                    className="glass rounded-2xl p-6 opacity-50 cursor-not-allowed relative overflow-hidden"
                                >
                                    <div className="absolute top-3 right-3">
                                        <span className="text-xs px-2 py-1 rounded-full bg-dark-700 text-dark-400">
                                            Coming Soon
                                        </span>
                                    </div>
                                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${tool.gradient} 
                                flex items-center justify-center mb-4 opacity-50`}>
                                        <tool.icon className="w-6 h-6 text-white" />
                                    </div>
                                    <h3 className="text-lg font-semibold text-dark-400 mb-1">{tool.name}</h3>
                                    <p className="text-dark-500 text-xs">{tool.description}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="py-12 border-t border-white/5">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500 to-accent-500 
                            flex items-center justify-center">
                                <FileEdit className="w-4 h-4 text-white" />
                            </div>
                            <span className="font-semibold text-white">PDF Master</span>
                        </div>
                        <p className="text-dark-400 text-sm text-center">
                            🔒 All processing happens locally in your browser. Your files never leave your device.
                        </p>
                        <p className="text-dark-500 text-sm">
                            © {new Date().getFullYear()} PDF Master
                        </p>
                    </div>
                </div>
            </footer>
        </div>
    )
}
