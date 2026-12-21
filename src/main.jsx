import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import PageErrorBoundary from './components/ui/PageErrorBoundary.jsx'
import { AuthProvider } from './context/AuthContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PageErrorBoundary>
      <AuthProvider>
        <App />
      </AuthProvider>
    </PageErrorBoundary>
  </StrictMode>,
)
