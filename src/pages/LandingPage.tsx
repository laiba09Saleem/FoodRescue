import { Link } from 'react-router-dom'
import { Heart, Leaf, Users, TrendingUp, CheckCircle, ArrowRight } from 'lucide-react'

export function LandingPage() {
  return (
    <div className="min-h-screen bg-offwhite">
      {/* Header */}
      <header className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-2">
              <img src="/logo.svg" alt="FoodRescue" className="h-10 w-10" />
              <span className="text-xl font-heading font-bold text-forest">FoodRescue</span>
            </div>
            <nav className="flex items-center gap-4 md:gap-8">
              <a href="#how-it-works" className="hidden md:inline text-darktext hover:text-fresh transition">How It Works</a>
              <a href="#impact" className="hidden md:inline text-darktext hover:text-fresh transition">Impact</a>
              <Link to="/login" className="text-fresh font-medium hover:text-fresh-dark transition text-sm md:text-base">Login</Link>
              <Link to="/register" className="btn btn-primary text-sm md:text-base px-3 py-1.5 md:px-4 md:py-2">Get Started</Link>
            </nav>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative py-20 lg:py-28 bg-gradient-to-br from-forest to-fresh overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-0 w-96 h-96 bg-white rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-mint rounded-full blur-3xl"></div>
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-heading font-bold text-white mb-6">
              Rescue More. Waste Less.<br />Feed More.
            </h1>
            <p className="text-xl md:text-2xl text-mint mb-8 max-w-3xl mx-auto">
              Connect surplus food with communities in need through intelligent rescue coordination
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/register" className="btn btn-primary bg-white text-forest hover:bg-mint inline-flex items-center justify-center gap-2 text-lg px-8 py-3">
                Start Rescuing Food <ArrowRight className="w-5 h-5" />
              </Link>
              <a href="#how-it-works" className="btn btn-outline border-white text-white hover:bg-white hover:text-forest inline-flex items-center justify-center text-lg px-8 py-3">
                Learn More
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Problem Statement */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-darktext mb-6">
              The Problem We're Solving
            </h2>
            <p className="text-lg text-gray-600 leading-relaxed">
              Every day, restaurants, bakeries, and wedding halls have surplus edible food while communities struggle with food insecurity. 
              The coordination is difficult — donors don't know which NGOs need food, volunteers may not be available, and pickups can fail. 
              <strong className="text-darktext"> FoodRescue bridges this gap with adaptive coordination that handles the entire rescue operation, 
              including when plans fail.</strong>
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 bg-mint/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-darktext mb-4">
              How FoodRescue Works
            </h2>
            <p className="text-lg text-gray-600">Complete rescue coordination from donation to delivery</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="card text-center">
              <div className="w-16 h-16 bg-fresh/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Heart className="w-8 h-8 text-fresh" />
              </div>
              <h3 className="text-xl font-heading font-semibold text-darktext mb-2">1. Donors List Food</h3>
              <p className="text-gray-600">Restaurants, bakeries, and caterers list surplus edible food with pickup details</p>
            </div>

            <div className="card text-center">
              <div className="w-16 h-16 bg-fresh/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Leaf className="w-8 h-8 text-fresh" />
              </div>
              <h3 className="text-xl font-heading font-semibold text-darktext mb-2">2. Smart Matching</h3>
              <p className="text-gray-600">System matches food with NGOs based on demand, capacity, and location</p>
            </div>

            <div className="card text-center">
              <div className="w-16 h-16 bg-fresh/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-fresh" />
              </div>
              <h3 className="text-xl font-heading font-semibold text-darktext mb-2">3. Volunteer Pickup</h3>
              <p className="text-gray-600">Volunteers accept assignments, confirm pickup, and deliver to NGOs</p>
            </div>

            <div className="card text-center">
              <div className="w-16 h-16 bg-fresh/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <TrendingUp className="w-8 h-8 text-fresh" />
              </div>
              <h3 className="text-xl font-heading font-semibold text-darktext mb-2">4. Verified Impact</h3>
              <p className="text-gray-600">Delivery confirmed with verification codes, impact tracked transparently</p>
            </div>
          </div>
        </div>
      </section>

      {/* Four Stakeholders */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-darktext mb-4">
              Four Connected Stakeholders
            </h2>
            <p className="text-lg text-gray-600">One ecosystem, multiple perspectives</p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            <div className="card border-l-4 border-fresh">
              <h3 className="text-xl font-heading font-semibold text-darktext mb-2">🍽️ Food Donors</h3>
              <p className="text-gray-600 mb-3">Restaurants, bakeries, wedding halls, caterers</p>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>List surplus food with pickup deadline</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>See matching recommendations</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>Track rescue operations</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>View impact metrics</span>
                </li>
              </ul>
            </div>

            <div className="card border-l-4 border-forest">
              <h3 className="text-xl font-heading font-semibold text-darktext mb-2">🏢 NGOs & Welfare Organizations</h3>
              <p className="text-gray-600 mb-3">Community care foundations, welfare networks</p>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>Publish food demand and capacity</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>Browse available donations</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>Accept full or partial quantities</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>Track incoming deliveries</span>
                </li>
              </ul>
            </div>

            <div className="card border-l-4 border-amber">
              <h3 className="text-xl font-heading font-semibold text-darktext mb-2">🚗 Volunteers</h3>
              <p className="text-gray-600 mb-3">Community volunteers with transport</p>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>Accept pickup assignments</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>Confirm pickup from donor</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>Deliver to NGO</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>Verify handover with code</span>
                </li>
              </ul>
            </div>

            <div className="card border-l-4 border-coral">
              <h3 className="text-xl font-heading font-semibold text-darktext mb-2">⚙️ Administrators</h3>
              <p className="text-gray-600 mb-3">Platform oversight and operations</p>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>Verify NGO registrations</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>Monitor all operations</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>Reassign failed pickups</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-fresh mt-0.5 flex-shrink-0" />
                  <span>View complete impact analytics</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Core Differentiators */}
      <section className="py-16 bg-gradient-to-br from-forest/5 to-fresh/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-darktext mb-4">
              What Makes FoodRescue Different
            </h2>
            <p className="text-lg text-fresh font-medium">Adaptive Food Rescue Coordination</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            <div className="text-center">
              <div className="w-12 h-12 bg-fresh text-white rounded-lg flex items-center justify-center mx-auto mb-4 text-2xl font-bold">1</div>
              <h3 className="text-lg font-heading font-semibold text-darktext mb-2">Partial Allocations</h3>
              <p className="text-gray-600 text-sm">One donation can be split across multiple NGOs based on their actual capacity</p>
            </div>

            <div className="text-center">
              <div className="w-12 h-12 bg-fresh text-white rounded-lg flex items-center justify-center mx-auto mb-4 text-2xl font-bold">2</div>
              <h3 className="text-lg font-heading font-semibold text-darktext mb-2">Failed Rescue Recovery</h3>
              <p className="text-gray-600 text-sm">When volunteers cancel, system handles reassignment automatically</p>
            </div>

            <div className="text-center">
              <div className="w-12 h-12 bg-fresh text-white rounded-lg flex items-center justify-center mx-auto mb-4 text-2xl font-bold">3</div>
              <h3 className="text-lg font-heading font-semibold text-darktext mb-2">Verified Delivery</h3>
              <p className="text-gray-600 text-sm">Hashed confirmation codes ensure food reaches intended recipients</p>
            </div>
          </div>
        </div>
      </section>

      {/* Impact Statistics */}
      <section id="impact" className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-darktext mb-4">
              Real-Time Impact
            </h2>
            <p className="text-lg text-gray-600">Transparent accountability at every step</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="text-4xl md:text-5xl font-heading font-bold text-fresh mb-2">2,450+</div>
              <div className="text-gray-600">Meals Rescued</div>
            </div>
            <div className="text-center">
              <div className="text-4xl md:text-5xl font-heading font-bold text-forest mb-2">42</div>
              <div className="text-gray-600">Active Donors</div>
            </div>
            <div className="text-center">
              <div className="text-4xl md:text-5xl font-heading font-bold text-amber mb-2">18</div>
              <div className="text-gray-600">Verified NGOs</div>
            </div>
            <div className="text-center">
              <div className="text-4xl md:text-5xl font-heading font-bold text-coral mb-2">67</div>
              <div className="text-gray-600">Active Volunteers</div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-gradient-to-r from-forest to-fresh">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl md:text-4xl font-heading font-bold text-white mb-6">
            Ready to Make an Impact?
          </h2>
          <p className="text-xl text-mint mb-8">
            Join our ecosystem and help rescue food before it goes to waste
          </p>
          <Link to="/register" className="btn btn-primary bg-white text-forest hover:bg-mint inline-flex items-center gap-2 text-lg px-8 py-3">
            Get Started Today <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-forest text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <img src="/logo.svg" alt="FoodRescue" className="h-8 w-8" />
                <span className="text-lg font-heading font-bold">FoodRescue</span>
              </div>
              <p className="text-mint text-sm">
                Rescue More. Waste Less. Feed More.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-3">Platform</h4>
              <ul className="space-y-2 text-sm text-mint">
                <li><a href="#how-it-works" className="hover:text-white transition">How It Works</a></li>
                <li><Link to="/login" className="hover:text-white transition">Login</Link></li>
                <li><Link to="/register" className="hover:text-white transition">Register</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-3">About</h4>
              <ul className="space-y-2 text-sm text-mint">
                <li><a href="#impact" className="hover:text-white transition">Impact</a></li>
                <li><a href="https://github.com" className="hover:text-white transition">GitHub</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-fresh/30 pt-8 text-center text-sm text-mint">
            <p>&copy; 2026 FoodRescue. Built with Kiro IDE for social impact.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
