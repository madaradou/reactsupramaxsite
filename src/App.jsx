import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { useLayoutEffect, lazy, Suspense } from 'react'
import { LanguageProvider } from './i18n/LanguageContext'
import Header from './components/Header'
import Footer from './components/Footer'
import ScrollReveal from './components/ScrollReveal'
import ErrorBoundary from './components/ErrorBoundary'
import Home from './pages/Home'

// Après une mise en ligne, les fichiers de l'ancienne version n'existent plus : un onglet
// resté ouvert se recharge une fois pour prendre la nouvelle, au lieu d'une page blanche.
const page = (load) => lazy(() => load().catch((error) => {
  const [visit] = performance.getEntriesByType('navigation')
  if (visit?.type === 'reload' && performance.now() < 15000) throw error
  window.location.reload()
  return new Promise(() => {})
}))

// Pages secondaires chargées à la demande : la carte (Leaflet) et reCAPTCHA
// ne sont plus téléchargés sur la page d'accueil.
const Services = page(() => import('./pages/Services'))
const About = page(() => import('./pages/About'))
const Realizations = page(() => import('./pages/Realizations'))
const Contact = page(() => import('./pages/Contact'))
// Sans le chat, le site reste utilisable.
const Chatbot = lazy(() => import('./components/Chatbot').catch(() => ({ default: () => null })))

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
