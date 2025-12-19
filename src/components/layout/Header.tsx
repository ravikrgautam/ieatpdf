import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
    FileText,
    Menu,
    X,
    Merge,
    Scissors,
    FileEdit,
    FileCode,
    Image,
    PenTool,
    Edit3
} from 'lucide-react'

const tools = [
    { name: 'Merge PDF', path: '/merge-pdf', icon: Merge },
    { name: 'Split PDF', path: '/split-pdf', icon: Scissors },
    { name: 'Manage PDF', path: '/manage-pdf', icon: FileEdit },
    { name: 'Edit PDF', path: '/edit-pdf', icon: Edit3 },
    { name: 'HTML to PDF', path: '/html-to-pdf', icon: FileCode },
    { name: 'JPG to PDF', path: '/jpg-to-pdf', icon: Image },
    { name: 'Sign PDF', path: '/sign-pdf', icon: PenTool },
]

export default function Header() {
    const [isMenuOpen, setIsMenuOpen] = useState(false)
    const location = useLocation()

    return (
        <header className="fixed top-0 left-0 right-0 z-50 glass border-b border-white/5">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-16">
                    {/* Logo */}
                    <Link to="/" className="flex items-center space-x-3 group">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 
                          flex items-center justify-center shadow-lg shadow-primary-500/25
                          group-hover:shadow-primary-500/40 transition-shadow duration-300">
                            <FileText className="w-5 h-5 text-white" />
                        </div>
                        <span className="text-xl font-bold gradient-text hidden sm:block">
                            PDF Master
                        </span>
                    </Link>

                    {/* Desktop Navigation */}
                    <nav className="hidden lg:flex items-center space-x-1">
                        {tools.map((tool) => {
                            const Icon = tool.icon
                            const isActive = location.pathname === tool.path
                            return (
                                <Link
                                    key={tool.path}
                                    to={tool.path}
                                    className={`flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium
                            transition-all duration-200 ${isActive
                                            ? 'bg-primary-500/20 text-primary-400'
                                            : 'text-dark-300 hover:text-white hover:bg-white/5'
                                        }`}
                                >
                                    <Icon className="w-4 h-4" />
                                    <span>{tool.name}</span>
                                </Link>
                            )
                        })}
                    </nav>

                    {/* Privacy Badge */}
                    <div className="hidden md:flex items-center space-x-2 text-sm">
                        <span className="px-3 py-1.5 rounded-full bg-green-500/10 text-green-400 
                           border border-green-500/20 font-medium">
                            🔒 100% Private
                        </span>
                    </div>

                    {/* Mobile menu button */}
                    <button
                        onClick={() => setIsMenuOpen(!isMenuOpen)}
                        className="lg:hidden p-2 rounded-lg text-dark-300 hover:text-white hover:bg-white/5"
                    >
                        {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                    </button>
                </div>
            </div>

            {/* Mobile Navigation */}
            {isMenuOpen && (
                <div className="lg:hidden glass border-t border-white/5 animate-slide-up">
                    <nav className="max-w-7xl mx-auto px-4 py-4 space-y-1">
                        {tools.map((tool) => {
                            const Icon = tool.icon
                            const isActive = location.pathname === tool.path
                            return (
                                <Link
                                    key={tool.path}
                                    to={tool.path}
                                    onClick={() => setIsMenuOpen(false)}
                                    className={`flex items-center space-x-3 px-4 py-3 rounded-xl text-base font-medium
                            transition-all duration-200 ${isActive
                                            ? 'bg-primary-500/20 text-primary-400'
                                            : 'text-dark-300 hover:text-white hover:bg-white/5'
                                        }`}
                                >
                                    <Icon className="w-5 h-5" />
                                    <span>{tool.name}</span>
                                </Link>
                            )
                        })}
                        <div className="pt-4 border-t border-white/5 mt-4">
                            <span className="px-4 py-2 text-sm text-green-400">
                                🔒 All processing happens in your browser
                            </span>
                        </div>
                    </nav>
                </div>
            )}
        </header>
    )
}
