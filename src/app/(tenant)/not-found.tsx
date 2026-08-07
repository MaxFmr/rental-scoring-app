/**
 * What a candidate sees when their link points at nothing — typically a listing
 * the landlord has since deleted. No link out: the candidate has no account and
 * nowhere in the product to go.
 */
export default function TenantNotFound() {
  return (
    <div className="card p-10 text-center">
      <h1 className="text-2xl font-bold text-slate-900">Ce lien n’est plus valide</h1>
      <p className="mt-2 text-slate-500">
        L’annonce a été retirée par le propriétaire. Rapprochez-vous de lui pour obtenir un lien à
        jour.
      </p>
    </div>
  );
}
