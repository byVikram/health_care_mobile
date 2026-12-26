// src/features/ancillary/staff/schedule/TakeJobSheet.tsx
//
// A tap on a "Needed now" row (or Take) opens the SAME request sheet as a live offer (IncomingOfferSheet), so she sees the request before
// she commits: who, what care and for how long, where, how far, what she collects. An instant request nobody took has no 30 s on it, so
// a "Waiting 6 min" chip stands where the ring would be; "Take it" / "Not now" replace Accept / Decline. An instant request holds her
// for about 90 minutes from now; a single scheduled day is added to her schedule. (A booking of several days is not taken from the row:
// she picks the days in the open job view.) The caller runs the take when she confirms. The patient's door, street and phone are not
// here: she sees them once she has taken the job.
import React from 'react'
import type { ProviderOffer } from '../../providerVisitService'
import type { OpenJob } from '../../providerOpenJobsService'
import { getProviderSpecialityCopy } from '../providerSpecialityCopy'
import { IncomingOfferSheet } from '../today/IncomingOfferSheet'

type Props = {
	job: OpenJob | null
	busy?: boolean
	/** The provider's speciality (catalogue key): the wording says visit, session or shift. */
	specialty?: string | null
	/** "Your next visit: 7:00 PM with Vikram K." */
	nextVisitLine?: string | null
	onClose: () => void
	onConfirm: (job: OpenJob) => Promise<void>
}

/** The open job in the shape the request sheet reads. `feePerVisit` already includes any tip, so the tip is not added again. */
const toOffer = (job: OpenJob): ProviderOffer => {
	const instant = job.kind === 'instant'
	const day = job.days[0]
	const [first, ...more] = job.services
	return {
		requestId: job.id,
		visitPublicId: null,
		serviceName: first ? (more.length ? `${first.name} +${more.length}` : first.name) : 'Care visit',
		patientName: job.patientName || null,
		bookingType: instant ? 'INSTANT' : 'SCHEDULED',
		scheduledDate: instant ? null : (day?.date ?? null),
		scheduledStartTime: instant ? null : (day?.startTime ?? null),
		scheduledEndTime: null,
		distanceKm: job.distanceKm,
		totalAmount: job.feePerVisit ?? null,
		tipAmount: 0,
		status: 'OPEN',
		expiresInMs: null,
		ageGender: job.ageGender || null,
		area: job.area || null,
		etaMinutes: null,
		services: job.services,
		note: job.note,
	}
}

export function TakeJobSheet({ job, busy = false, specialty = null, nextVisitLine = null, onClose, onConfirm }: Props) {
	return (
		<IncomingOfferSheet
			offer={job ? toOffer(job) : null}
			copy={getProviderSpecialityCopy(specialty)}
			phase="open"
			secondsLeft={null}
			waiting={job?.waiting ?? null}
			busy={busy}
			nextVisitLine={nextVisitLine}
			acceptLabel="Take it"
			declineLabel="Not now"
			footNote={job?.kind === 'instant' ? 'Still open · the first to take it gets the visit' : null}
			onAccept={() => {
				if (job) void onConfirm(job)
			}}
			onDecline={onClose}
			// Android back must not abandon a take that is already running.
			onClose={() => {
				if (!busy) onClose()
			}}
		/>
	)
}
