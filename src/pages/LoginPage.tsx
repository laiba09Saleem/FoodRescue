import { useState, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/common/Button'
import { AlertCircle } from 'lucide-react'

export function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (authError) throw authError

      // Read role from JWT user_metadata (set when profile was created)
      // This avoids a profiles table query before the session is fully established
      const role = data.user.user_metadata?.role as string | undefined

      if (!role) {
        // Fallback: query profiles table
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .single()
        if (profileError) throw new Error('Profile not found. Please contact support.')
        data.user.user_metadata.role = profile.role
      }

      const resolvedRole = data.user.user_metadata?.role as string

      // Redirect based on role
      switch (resolvedRole) {
        case 'donor':
          navigate('/donor/dashboard')
          break
        case 'ngo':
          navigate('/ngo/dashboard')
          break
        case 'volunteer':
          navigate('/volunteer/dashboard')
          break
        case 'admin':
          navigate('/admin/dashboard')
          break
        default:
          navigate('/')
      }
    } catch (err: any) {
      setError(err.message || 'Failed to log in')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-forest to-fresh flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-4">
            <img src="/logo.svg" alt="FoodRescue" className="h-12 w-12" />
            <span className="text-2xl font-heading font-bold text-white">FoodRescue</span>
          </Link>
          <p className="text-mint">Rescue More. Waste Less. Feed More.</p>
        </div>

        {/* Login Card */}
        <div className="card">
          <h1 className="text-2xl font-heading font-bold text-darktext mb-6">Welcome Back</h1>

          {error && (
            <div className="mb-6 p-4 bg-coral/10 border border-coral/20 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-coral flex-shrink-0 mt-0.5" />
              <p className="text-sm text-coral">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Email</label>
              <input
                type="email"
                className="input"
                placeholder="your.email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div>
              <label className="label">Password</label>
              <input
                type="password"
                className="input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              isLoading={loading}
            >
              {loading ? 'Logging in...' : 'Log In'}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-gray-600">
            Don't have an account?{' '}
            <Link to="/register" className="text-fresh font-medium hover:text-fresh-dark">
              Register here
            </Link>
          </div>

          {/* Demo Accounts Info */}
          <div className="mt-6 p-4 bg-mint/50 rounded-lg">
            <p className="text-xs font-medium text-darktext mb-2">Demo Accounts:</p>
            <ul className="text-xs text-gray-600 space-y-1">
              <li>• donor1@foodrescue.demo / Demo@123</li>
              <li>• ngo1@foodrescue.demo / Demo@123</li>
              <li>• volunteer1@foodrescue.demo / Demo@123</li>
              <li>• admin@foodrescue.demo / Admin@123</li>
            </ul>
          </div>
        </div>

        <div className="mt-6 text-center">
          <Link to="/" className="text-sm text-mint hover:text-white transition">
            ← Back to Home
          </Link>
        </div>
      </div>
    </div>
  )
}
