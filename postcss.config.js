/**
 * Das Handy in der Stadt (features/world/PhoneDevice.tsx) ist schmal, auch wenn der Bildschirm breit ist.
 * Tailwinds sm:/md:/lg:/xl: fragen aber nur nach dem Bildschirm. Darum gelten sie innerhalb von .handy nicht:
 * Die Seiten zeigen dort immer ihre Handy-Ansicht. :where() ändert die Stärke der Regel nicht.
 */
const phoneIsNarrow = {
  postcssPlugin: 'phone-is-narrow',
  OnceExit(root) {
    // Höhen wie h-[62vh] meinen im Handy dessen Bildschirm, nicht den des Geräts (--vh steht in .handy-screen)
    root.walkDecls((d) => { if (d.parent.type === 'rule' && /vh\\\]/.test(d.parent.selector)) d.value = d.value.replace(/([\d.]+)d?vh/g, 'calc($1 * var(--vh, 1vh))') })
    root.walkAtRules('media', (at) => {
      if (!/^\(min-width:\s*\d+px\)$/.test(at.params)) return
      at.walkRules((r) => { r.selectors = r.selectors.map((s) => s.replace(/\.(?:sm|md|lg|xl|2xl)\\:(?:\\[0-9a-f]{1,6} ?|\\.|[\w-])+/, '$&:where(:not(.handy *))')) })
    })
  },
}

export default { plugins: [(await import('tailwindcss')).default, (await import('autoprefixer')).default, phoneIsNarrow] }
