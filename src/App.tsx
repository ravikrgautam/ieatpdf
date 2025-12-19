import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Header from './components/layout/Header'
import Dashboard from './pages/Dashboard'
import HtmlToPdf from './pages/HtmlToPdf'
import ManagePdf from './pages/ManagePdf'
import MergePdf from './pages/MergePdf'
import SplitPdf from './pages/SplitPdf'
import JpgToPdf from './pages/JpgToPdf'
import SignPdf from './pages/SignPdf'
import EditPdf from './pages/EditPdf'

function App() {
    return (
        <Router>
            <div className="min-h-screen">
                <Header />
                <main className="pt-20">
                    <Routes>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/html-to-pdf" element={<HtmlToPdf />} />
                        <Route path="/manage-pdf" element={<ManagePdf />} />
                        <Route path="/merge-pdf" element={<MergePdf />} />
                        <Route path="/split-pdf" element={<SplitPdf />} />
                        <Route path="/jpg-to-pdf" element={<JpgToPdf />} />
                        <Route path="/sign-pdf" element={<SignPdf />} />
                        <Route path="/edit-pdf" element={<EditPdf />} />
                    </Routes>
                </main>
            </div>
        </Router>
    )
}

export default App
