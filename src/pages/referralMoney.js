// Exact fixed-point UI checks; server remains authoritative. Never guess exchange rate.
const D = 100000000n
function scaled(value, whole, places) {
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) return null
    value = String(value)
  }
  if (typeof value !== 'string' || !new RegExp(`^(0|[1-9]\\d{0,${whole-1}})(?:\\.(\\d{1,${places}}))?$`).test(value)) return null
  const [a,b=''] = value.split('.')
  return BigInt(a)*10n**BigInt(places)+BigInt(b.padEnd(places,'0')||'0')
}
export function diamondUnits(value) {return scaled(value,16,8)}
export function diamondText(n) {return `${n/D}${n%D?'.'+String(n%D).padStart(8,'0').replace(/0+$/,''):''}`}
export function wholeMax(balance) {const n=diamondUnits(balance);return n===null?'':String(n/D)}
export function transferCheck(amount,balance) {
  const n=diamondUnits(amount), b=diamondUnits(balance)
  if(n===null||n<=0n||n%D!==0n) return {ok:false,reason:'wholeRequired'}
  if(b===null||n>b) return {ok:false,reason:'insufficient'}
  return {ok:true,diamonds:diamondText(n),remaining:diamondText(b-n)}
}
export function withdrawalCheck(amount,balance,rate) {
  const n=diamondUnits(amount), b=diamondUnits(balance), r=scaled(rate,12,12)
  if(r===null||r<=0n) return {ok:false,reason:'termsUnavailable'}
  if(n===null||n<=0n) return {ok:false,reason:'positiveRequired'}
  if(b===null||n>b) return {ok:false,reason:'insufficient'}
  const product=n*r, divisor=10n**18n
  if(product<1000n*divisor) return {ok:false,reason:'minimum'}
  if(product%divisor!==0n) return {ok:false,reason:'exactCents'}
  const cents=product/divisor
  if(cents>=10n**14n) return {ok:false,reason:'tooLarge'}
  return {ok:true,diamonds:diamondText(n),usd:`${cents/100n}.${String(cents%100n).padStart(2,'0')}`,remaining:diamondText(b-n)}
}
export function withdrawalMax(balance,rate) {
  const b=diamondUnits(balance), r=scaled(rate,12,12)
  if(b===null||r===null||r<=0n) return ''
  let a=r,c=10n**18n;while(c){[a,c]=[c,a%c]}
  const step=10n**18n/a
  const upper=((10n**14n-1n)*10n**18n)/r
  const capped=b<upper?b:upper
  return diamondText(capped/step*step)
}
export function displayUsd(value) {
  const n=scaled(value,12,2)
  return n===null?'—':`$${n/100n}.${String(n%100n).padStart(2,'0')}`
}
