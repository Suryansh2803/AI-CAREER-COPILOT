import { Component } from 'react'

export default class PageErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <main className="min-h-screen grid place-items-center px-6 text-center">
        <div role="alert">
          <h1 className="text-xl font-semibold">This page couldn’t load</h1>
          <p className="my-4 text-gray-400">Check your connection and try again.</p>
          <button className="text-cyan-400 underline" onClick={() => window.location.reload()}>
            Reload page
          </button>
        </div>
      </main>
    )
  }
}
