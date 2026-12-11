import './AuthorIncomeProtectionBanner.css'

// Display only. The parent supplies the authenticated Backend's protection state.
// Do not calculate financial eligibility or make a request from this component.
export default function AuthorIncomeProtectionBanner({ protection }) {
  if (protection?.active !== true) return null

  return (
    <div
      className="shadow-author-income-protection-banner"
      aria-hidden="true"
    />
  )
}
