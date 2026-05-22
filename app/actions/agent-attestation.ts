"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { deals, settlements } from "@/db/schema";
import type { RecoupPolicy } from "@/lib/settlementTemplates";
import {
  makeEnvelopeId,
  requiresOfferAttestation,
  requiresRecoupPolicyOnSign,
} from "@/lib/offerAttestation";
import { getShowById } from "@/lib/queries";

/** Agent portal / DocuSign — locks contract terms. Bookers cannot call this. */
export async function signOfferViaAgentPortal(
  showId: string,
  input: {
    recoupPolicy?: RecoupPolicy;
    signerName: string;
    agreed: boolean;
  },
) {
  if (!input.agreed) {
    throw new Error("You must agree to the contract terms to sign.");
  }

  const data = await getShowById(showId);
  if (!data?.deal) throw new Error("Show or deal not found.");

  const { deal, ticketSales, expenses, recoups } = data;
  if (!requiresOfferAttestation(deal)) {
    throw new Error("This deal type does not require agent portal attestation.");
  }

  const needsPolicy = requiresRecoupPolicyOnSign(deal, recoups, {
    deal,
    ticketSales,
    expenses,
    recoups,
  });

  if (needsPolicy && !input.recoupPolicy) {
    throw new Error("Select how marketing recoups interact with the expense cap.");
  }

  const signer = input.signerName.trim();
  if (!signer) throw new Error("Signer name is required.");

  await db
    .update(deals)
    .set({
      settlementRecoupPolicy: input.recoupPolicy ?? null,
      termsLockedAt: new Date(),
      agentAttestedBy: signer,
      agentAttestedAt: new Date(),
      attestationChannel: "docusign",
      attestationEnvelopeId: makeEnvelopeId(showId),
    })
    .where(eq(deals.showId, showId));

  revalidatePath(`/shows/${showId}`);
  revalidatePath(`/shows/${showId}/settle`);
  revalidatePath("/portal");
  revalidatePath(`/portal/sign/${showId}`);
}

/** Post-show: agent confirms worksheet total in portal (not booker-entered). */
export async function signSettlementViaAgentPortal(
  showId: string,
  input: { signoffText: string; agreed: boolean },
) {
  if (!input.agreed) throw new Error("Confirm the worksheet before signing.");

  const data = await getShowById(showId);
  if (!data?.deal) throw new Error("Show not found.");
  if (!data.deal.termsLockedAt) {
    throw new Error("Offer must be signed in the agent portal before post-show sign-off.");
  }

  const text = input.signoffText.trim();
  if (!text) throw new Error("Sign-off text is required.");

  await db
    .update(settlements)
    .set({
      agentSignoffText: text,
      agentSignedAt: new Date(),
    })
    .where(eq(settlements.showId, showId));

  revalidatePath(`/shows/${showId}/settle`);
  revalidatePath(`/portal/settlement/${showId}`);
}
