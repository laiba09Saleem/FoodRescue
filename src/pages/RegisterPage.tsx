import { useState, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/common/Button'
import { AlertCircle, CheckCircle } from 'lucide-react'
import { UserRole } from '@/types/database.types'

export function RegisterPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<'account' | 'profile'>('account')
  const [role, setRole] = useState<UserRole>('donor')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [organizationName, setOrganizationName] = useState('')
  const [city, setCity] = useState('Lahore')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)

  const handleAccountSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      // Create auth user
      const { data, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: role,
          },
        },
      })

      if (authError) throw authError
      if (!data.user) throw new Error('User creation failed')

      setUserId(data.user.id)

      // Create profile
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: data.user.id,
          full_name: fullName,
          email: email,
          phone: phone || null,
          role: role,
          account_status: 'active',
        })

      if (profileError) throw profileError

      setStep('profile')
    } catch (err: any) {
      setError(err.message || 'Failed to create account')
    } finally {
      setLoading(false)
    }
  }

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    if (!userId) {
      setError('User ID not found')
      setLoading(false)
      return
    }

    try {
      // Create role-specific profile
      if (role === 'donor') {
        const { error } = await supabase.from('donor_profiles').insert({
          user_id: userId,
          organization_name: organizationName || null,
          city: city,
          verification_status: 'pending',
        })
        if (error) throw error
      } else if (role === 'ngo') {
        const { error } = await supabase.from('ngo_profiles').insert({
          user_id: userId,
          organization_name: organizationName,
          city: city,
          verification_status: 'pending',
          is_demo: false,
        })
        if (error) throw error
      } else if (role === 'volunteer') {
        const { error } = await supabase.from('volunteer_profiles').insert({
          user_id: userId,
          city: city,
          availability_status: 'available',
        })
        if (error) throw error
      }

      // Redirect based on role
      switch (role) {
        case 'donor':
          navigate('/donor/dashboard')
          break
        case 'ngo':
          navigate('/ngo/dashboard')
          break
        case 'volunteer':
          navigate('/volunteer/dashboard')
          break
        default:
          navigate('/')
      }
    } catch (err: any) {
      setError(err.message || 'Failed to create profile')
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
          <p className="text-mint">Join the food rescue ecosystem</p>
        </div>

        {/* Register Card */}
        <div className="card">
          <h1 className="text-2xl font-heading font-bold text-darktext mb-2">Create Account</h1>
          <p className="text-sm text-gray-600 mb-6">
            {step === 'account' ? 'Step 1 of 2: Account Details' : 'Step 2 of 2: Profile Details'}
          </p>

          {error && (
            <div className="mb-6 p-4 bg-coral/10 border border-coral/20 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-coral flex-shrink-0 mt-0.5" />
              <p className="text-sm text-coral">{error}</p>
            </div>
          )}

          {step === 'account' ? (
            <form onSubmit={handleAccountSubmit} className="space-y-4">
              <div>
                <label className="label">I am a...</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('donor')}
                    className={`p-3 rounded-lg border-2 transition text-sm font-medium ${
                      role === 'donor'
                        ? 'border-fresh bg-fresh/10 text-fresh'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    Donor
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('ngo')}
                    className={`p-3 rounded-lg border-2 transition text-sm font-medium ${
                      role === 'ngo'
                        ? 'border-fresh bg-fresh/10 text-fresh'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    NGO
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('volunteer')}
                    className={`p-3 rounded-lg border-2 transition text-sm font-medium ${
                      role === 'volunteer'
                        ? 'border-fresh bg-fresh/10 text-fresh'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    Volunteer
                  </button>
                </div>
              </div>

              <div>
                <label className="label">Full Name</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  className="input"
                  placeholder="your.email@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="label">Phone (Optional)</label>
                <input
                  type="tel"
                  className="input"
                  placeholder="+92-300-1234567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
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
                  minLength={6}
                />
                <p className="text-xs text-gray-500 mt-1">At least 6 characters</p>
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                isLoading={loading}
              >
                {loading ? 'Creating Account...' : 'Continue'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div className="p-4 bg-mint/50 rounded-lg flex items-start gap-3 mb-4">
                <CheckCircle className="w-5 h-5 text-fresh flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-darktext">Account Created!</p>
                  <p className="text-xs text-gray-600">Complete your profile to get started</p>
                </div>
              </div>

              {(role === 'donor' || role === 'ngo') && (
                <div>
                  <label className="label">
                    {role === 'donor' ? 'Organization Name (Optional)' : 'Organization Name'}
                  </label>
                  <input
                    type="text"
                    className="input"
                    placeholder={
                      role === 'donor' ? 'e.g., Green Table Restaurant' : 'e.g., Community Care Foundation'
                    }
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    required={role === 'ngo'}
                  />
                </div>
              )}

              <div>
                <label className="label">City</label>
                <select
                  className="input"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                >
                  <option value="Lahore">Lahore</option>
                  <option value="Karachi">Karachi</option>
                  <option value="Islamabad">Islamabad</option>
                  <option value="Rawalpindi">Rawalpindi</option>
                  <option value="Faisalabad">Faisalabad</option>
                </select>
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                isLoading={loading}
              >
                {loading ? 'Creating Profile...' : 'Complete Registration'}
              </Button>
            </form>
          )}

          <div className="mt-6 text-center text-sm text-gray-600">
            Already have an account?{' '}
            <Link to="/login" className="text-fresh font-medium hover:text-fresh-dark">
              Log in here
            </Link>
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
