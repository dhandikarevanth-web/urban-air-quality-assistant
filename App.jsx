import { Routes, Route, Link } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import LiveAQI from './pages/LiveAQI.jsx'
import PollutionMap from './pages/PollutionMap.jsx'
import Assistant from './pages/Assistant.jsx'
import Health from './pages/Health.jsx'
import Forecast from './pages/Forecast.jsx'
import SmartRoutes from './pages/SmartRoutes.jsx'
import Report from './pages/Report.jsx'
import Analytics from './pages/Analytics.jsx'
import About from './pages/About.jsx'

function NotFound() {
  return (
    <div className="card text-center">
      <h1 className="text-2xl font-bold text-forest-900">Page not found</h1>
      <Link to="/" className="btn btn-primary mt-4">Go to dashboard</Link>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="live" element={<LiveAQI />} />
        <Route path="map" element={<PollutionMap />} />
        <Route path="assistant" element={<Assistant />} />
        <Route path="health" element={<Health />} />
        <Route path="forecast" element={<Forecast />} />
        <Route path="routes" element={<SmartRoutes />} />
        <Route path="report" element={<Report />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="about" element={<About />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
