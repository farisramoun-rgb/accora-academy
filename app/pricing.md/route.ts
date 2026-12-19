import { NextResponse } from "next/server";

export async function GET() {
  const md = `# Accora Academy — Pricing

## Free (Starter)
- Price: \$0/month
- Users: 1
- Features: Full CPA and CMA curriculum access, AI tutor (free tier limits), concept simulators, mock exams, progress tracking
- Certification access: One section at a time

## Paid
- Price: Starting at \$29/month (billed annually) or \$35/month (billed monthly)
- Users: 1–5 depending on plan
- Features: Everything in Starter, plus unlimited AI tutor, full certification access (all sections), unlimited mock exams, TBS practice cases, priority support, certificate of completion
- Certification access: Full CPA or CMA certification

## Billing
- Interval: Monthly or yearly (yearly includes a 7-day free trial)
- Currency: USD
- Payment: Polar.sh (merchant of record)
- Refund: 14-day money-back guarantee
- Cancel: Anytime, access continues through the current billing period

## Contact
- Email: support@accoraacademy.com
- URL: https://accoraacademy.com/pricing
`;

  return new Response(md, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
