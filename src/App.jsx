import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { useLayoutEffect, lazy, Suspense } from 'react'
import { LanguageProvider } from './i18n/LanguageContext'
import Header from './components/Header'
import Footer from './components/Footer'
import ScrollReveal from './components/ScrollReveal'
import ErrorBoundary from './components/ErrorBoundary'
import Home from './pages/Home'

// Pages secondaires chargées à la demande : la carte (Leaflet) et reCAPTCHA
// ne sont plus téléchargés sur la page d'accueil.
const Services = lazy(() => import('./pages/Services'))
const About = lazy(() => import('./pages/About'))
const Realizations = lazy(() => import('./pages/Realizations'))
const Contact = lazy(() => import('./pages/Contact'))
const Chatbot = lazy(() => import('./components/Chatbot'))

function ScrollToTop() {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    // 'instant' : sinon scroll-behavior: smooth fait défiler toute la nouvelle page.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <ScrollToTop />
        <ScrollReveal />
        <Header />
        <main>
          <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/services" element={<Services />} />
              <Route path="/a-propos" element={<About />} />
              <Route path="/realisations" element={<Realizations />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </Suspense>
        </main>
        <Footer />
        <Suspense fallback={null}>
          <Chatbot />
        </Suspense>
      </LanguageProvider>
    </BrowserRouter>
  )
}
