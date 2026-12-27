import EmploymentExchangeCasebook from '../features/employmentExchangeCasebook/EmploymentExchangeCasebook.jsx';

/**
 * Existing route host for /employment-exchange-registration-renewal.
 * Extended in place with the modular Employment Exchange Casebook (#6100)
 * instead of duplicating routes or creating a competing page.
 */
export default function EmploymentExchangeRenewalWorkspace(props) {
  return <EmploymentExchangeCasebook {...props} />;
}
