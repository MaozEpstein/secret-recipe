import { Component, type ReactNode } from 'react';

/**
 * A screen that could not be drawn does not leave a white page. Another address gets a new chance,
 * so whoever is stuck on one screen can go on using the others.
 */
export class Rescue extends Component<{ path: string; children: ReactNode }, { failed: string | null }> {
  override state = { failed: null };
  static getDerivedStateFromError() { return { failed: '' }; }
  override componentDidUpdate(before: { path: string }) { if (this.state.failed !== null && before.path !== this.props.path) this.setState({ failed: null }); }
  override render() {
    if (this.state.failed === null) return this.props.children;
    return (
      <main className="settings">
        <h1>המסך הזה לא נפתח</h1>
        <p role="alert">משהו השתבש. המתכונים והשינויים ששמרת לא נמחקו.</p>
        <p><button type="button" className="main-btn" onClick={() => location.reload()}>לנסות שוב</button></p>
        <p><a className="settings-back" href="#/">למסך הבית</a></p>
      </main>
    );
  }
}
