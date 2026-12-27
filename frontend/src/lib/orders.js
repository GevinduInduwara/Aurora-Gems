// Remembers the email for orders placed in this tab, so guests can see their order without typing it again.
export const rememberOrder = (number, email) => { try { sessionStorage.setItem(`order:${number}`, email); } catch { /* they can type it */ } };
export const rememberedEmail = (number) => { try { return sessionStorage.getItem(`order:${number}`) || ''; } catch { return ''; } };

// PayHere takes a normal form post, which leaves this site for its payment page.
export function submitPayment({ action, fields }) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = action;
  for (const [name, value] of Object.entries(fields)) form.append(Object.assign(document.createElement('input'), { type: 'hidden', name, value }));
  document.body.append(form);
  form.submit();
}
