// src/features/consultation/ConsultationPage.tsx
//
// Doctor's active-consultation workspace (the "Consultation" design: dark patient header that folds on scroll, two tabs).
// Reached from VerifyAccessPage once the patient-consent OTP is verified.
//   Today's consultation: reason for visit and the folded medical summary, the vitals card (VitalsNotesCard / RecordVitalsSheet, unchanged),
//   the clinical notes (Type or Scribble on the prescription page), medicines, tests, an optional referral and the follow-up. "Review & send"
//   shows the prescription as the patient will read it; "Sign & send" submits the notes (final) and completes the visit.
//   Past records: prescriptions, laboratory (HbA1c trend and files) and the vitals history, folded.
// Real data throughout (patient, appointment, treatment history, reports, vitals, and a real treatment record through POST/PATCH
// /api/treatments). On Sign & send the medicines and tests go as data (the `prescription` part of the notes submission; the server draws
// them on the prescription page) and the referral, which has no place of its own yet, is written into the notes text
// (consultationRx.composeRxNotes). See docs/consultation-redesign-backend.md.
// Voice dictation (expo-speech-recognition) stays commented out below.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
	ActivityIndicator,
	Modal,
	ScrollView,
	ScrollViewInstance,
	StyleSheet,
	Text,
	TextInput,
	TouchableOpacity,
	View,
} from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { useAuth } from '../../context/AuthContext'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import SignatureCanvas, { SignatureViewRef } from 'react-native-signature-canvas'
// Voice notes (expo-speech-recognition) are commented out for now -- the native module isn't
// available in Expo Go (Android-only even in a dev build), and development is happening in Expo
// Go. Re-enable by uncommenting this import and every "Voice mode" block below once a dev client
// is available.
// import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition'
import { Asset } from 'expo-asset'
import * as FileSystem from 'expo-file-system/legacy'
import Toast from 'react-native-toast-message'

import { AppInfoBanner, AppSkeleton, AppSoftCard, ConsultationNotesImage } from '../../components/common'
import { createReferral, drName } from '../referrals/referralService'
import { sheetErrorMessage, type SheetResult } from '../../components/common/booking/useSheetOutcome'
import { APP_COLORS } from '../../config/theme'
import { ROUTES } from '../../navigation/routes'
import ApiService, { showStatusModal } from '../../services/apiService'
import { updateAppointmentsStatus } from '../../services/appointmentService'
import { getStatusIdByLabel } from '../doctor/doctorService'
import { API_ENDPOINTS } from '../../constants/apiUrls'
import DicomViewer from './components/DicomViewer'
import { RecordVitalsSheet } from './components/RecordVitalsSheet'
import { VitalsNotesCard } from './components/VitalsNotesCard'
import { ConsultationHeader } from './components/ConsultationHeader'
import { ConsultationMenu } from './components/ConsultationMenu'
import { MedicinesCard } from './components/MedicinesCard'
import { PastRecordsTab } from './components/PastRecordsTab'
import { FollowUpCard, ReferralBlock } from './components/ReferralFollowUp'
import { TrackSwitch } from './components/RxControls'
import { RxPreview } from './components/RxPreview'
import { TestsCard } from './components/TestsCard'
import { VisitOverview } from './components/VisitOverview'
import { usePrescriptionLook } from './usePrescriptionLook'
import {
	buildPrescription,
	composeRxNotes,
	followUpIso,
	followUpLine,
	followUpOptionFor,
	type FollowUpOption,
	type RxMedicine,
	type RxTest,
	type RxReferral,
} from './consultationRx'
import { DoctorActionSheet } from '../doctor/components/DoctorActionSheet'
import {
	patientService,
	treatmentService,
	type DocterDetails,
	type LaboratoryReportRecord,
	type PatientDetails,
	type RadiologyReportRecord,
	type TreatmentRecord,
} from './ConsultationService'
import { getLatestVitals, getRecentVitals, type VitalRecord } from './VitalsService'
import { useRecordVitals, type RecentLoad } from './useRecordVitals'
import { TODAYS_VITALS_LOOKBACK_DAYS, bodyMetrics, todaysVitals } from './vitalsEntry'
import { buildS3Url } from '../../utils/s3Utils'
import { bookingRef } from '../../utils/formatters'
import { formatFullDate, parseDateOnly } from '../../utils/date'
import { PrescriptionPaper } from './components/PrescriptionPaper'
import { dateLabelOf, formatTime12h, isVideoMode } from '../doctor/scheduleUtils'
import { openWebUrl } from '../../utils/safeLinking'

const SAMPLE_DICOM_MODULE = require('../../assets/dicon/sample-dicon.dcm')

const INK = APP_COLORS.ink
const INK_MUTED = APP_COLORS.inkMuted
const DIVIDER = APP_COLORS.divider
const PAGE_BG = APP_COLORS.pageBg
const PRIMARY = APP_COLORS.primary

/** The three pens of the scribble pad. */
const PENS = [
	{ color: '#12373E', label: 'Dark pen' },
	{ color: '#2463A8', label: 'Blue pen' },
	{ color: '#B42318', label: 'Red pen' },
]

/** How long to wait for the canvas to hand back its drawing before falling back to the last one it reported. */
const CANVAS_CAPTURE_TIMEOUT_MS = 1500

type TabId = 'today' | 'past'
type NoteMode = 'type' | 'scribble' | 'voice'
// The doctor reaches this screen through the patient's consent OTP, so the visit is already under way: there is no "start" step.
type Phase = 'live' | 'sent'

// ── Formatting helpers ──────────────────────────────────────────────────────

function formatDate(dateString?: string | null): string {
	if (!dateString) return '--'
	const date = new Date(dateString)
	if (isNaN(date.getTime())) return dateString
	return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function resolveAvatar(patient: PatientDetails | null): string | undefined {
	if (!patient) return undefined
	const key = patient.avatar ?? patient.avatar_s3_key
	return buildS3Url(key) ?? undefined
}

function asText(v: unknown): string {
	if (Array.isArray(v)) return v.filter(Boolean).join(', ')
	return v ? String(v) : ''
}

function asList(v: unknown): string[] {
	if (Array.isArray(v)) return v.filter(Boolean).map(String)
	if (typeof v === 'string' && v.trim()) return [v.trim()]
	return []
}

function parseNumeric(v?: string | null): number | null {
	if (!v) return null
	const n = parseFloat(String(v).replace(/[^\d.]/g, ''))
	return Number.isFinite(n) ? n : null
}

function computeBmi(heightStr?: string | null, weightStr?: string | null): string | null {
	const heightCm = parseNumeric(heightStr)
	const weightKg = parseNumeric(weightStr)
	if (!heightCm || !weightKg) return null
	const bmi = weightKg / Math.pow(heightCm / 100, 2)
	return bmi.toFixed(1)
}

function humanizeSeverity(s?: string | null): string {
	if (!s) return ''
	return s.charAt(0).toUpperCase() + s.slice(1)
}

function ordinal(n: number): string {
	const s = ['th', 'st', 'nd', 'rd']
	const v = n % 100
	return n + (s[(v - 20) % 10] || s[v] || s[0])
}

// ── Reports tab: merge lab / radiology / ancillary into one honest list ────

interface ReportItem {
	id: string
	kind: 'lab' | 'radiology' | 'ancillary'
	name: string
	meta: string
	statusLabel: string
	statusTone: { bg: string; fg: string }
	date: string
	fileUrl?: string | null
	dicomKeys?: string[] | null
}

const REPORT_TONES = {
	green: { bg: APP_COLORS.successBg, fg: APP_COLORS.success },
	amber: { bg: APP_COLORS.warningBg, fg: APP_COLORS.warning },
	grey: { bg: '#F0F4F4', fg: INK_MUTED },
}

function labToReportItem(r: LaboratoryReportRecord): ReportItem {
	const hasResults = r.result_values && Object.keys(r.result_values).length > 0
	return {
		id: `lab-${r.id}`,
		kind: 'lab',
		name: r.summary_findings ? 'Lab report' : 'Lab report',
		meta: `Karolahealth Labs · ${formatDate(r.uploaded_at)}`,
		statusLabel: r.summary_findings ? r.summary_findings : hasResults ? 'Results available' : 'Pending review',
		statusTone: r.summary_findings ? REPORT_TONES.amber : REPORT_TONES.grey,
		date: r.uploaded_at,
		fileUrl: r.report_pdf_s3_key,
	}
}

function radToReportItem(r: RadiologyReportRecord): ReportItem {
	return {
		id: `rad-${r.id}`,
		kind: 'radiology',
		name: 'Radiology scan',
		meta: `Karolahealth Radiology · ${formatDate(r.uploaded_at)}`,
		statusLabel: r.summary_findings ? r.summary_findings : 'View images',
		statusTone: REPORT_TONES.grey,
		date: r.uploaded_at,
		fileUrl: r.report_pdf_s3_key,
		dicomKeys: r.dicom_images_s3_keys,
	}
}

function ancillaryToReportItem(r: any, i: number): ReportItem {
	return {
		id: `anc-${r.id ?? i}`,
		kind: 'ancillary',
		name: r.title || 'Patient-uploaded file',
		meta: `Uploaded by patient · ${formatDate(r.created_at || r.uploaded_at)}`,
		statusLabel: 'Patient file',
		statusTone: REPORT_TONES.grey,
		date: r.created_at || r.uploaded_at || '',
		fileUrl: r.file_s3_key,
	}
}

// ── HbA1c trend: only rendered when >=2 real lab result points exist ───────

function extractHbA1cSeries(labs: LaboratoryReportRecord[]): { date: string; value: number }[] {
	const points: { date: string; value: number }[] = []
	labs.forEach((r) => {
		if (!r.result_values) return
		const key = Object.keys(r.result_values).find((k) =>
			k
				.toLowerCase()
				.replace(/[^a-z0-9]/g, '')
				.includes('hba1c')
		)
		if (!key) return
		const raw = r.result_values[key]
		const value = parseNumeric(String(raw))
		if (value !== null) points.push({ date: r.uploaded_at, value })
	})
	return points.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
}

// ── Component ────────────────────────────────────────────────────────────────

/**
 * The consultation workspace (notes, scribble, prescription) is the doctor's. A patient, or any other role, who ends up here
 * (a deep link, a shared screen) gets this notice instead: the server refuses their writes anyway, and the screen should not offer
 * them.
 */
function DoctorOnlyNotice() {
	const navigation = useNavigation<any>()
	return (
		<View style={styles.doctorOnly}>
			<Text style={styles.doctorOnlyTitle}>This page is for doctors</Text>
			<Text style={styles.doctorOnlyText}>
				Consultation notes and prescriptions are written by your doctor. You can read them from your visit
				summary.
			</Text>
			<TouchableOpacity
				onPress={() => navigation.goBack()}
				accessibilityRole="button"
				accessibilityLabel="Go back"
				style={styles.doctorOnlyButton}
			>
				<Text style={styles.doctorOnlyButtonText}>Go back</Text>
			</TouchableOpacity>
		</View>
	)
}

/** "12 Jun 2026, 6:14 PM" on the clinic's clock, for a timestamp from the server (UTC, with or without the Z). */
const formatSavedAt = (iso: string) =>
	new Date(/(Z|[+-]\d\d:?\d\d)$/.test(iso) ? iso : `${iso}Z`).toLocaleString('en-IN', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
		hour12: true,
		timeZone: 'Asia/Kolkata',
	})

export default function ConsultationPage() {
	const { role } = useAuth()
	return role === 'doctor' ? <DoctorConsultation /> : <DoctorOnlyNotice />
}

function DoctorConsultation() {
	const navigation = useNavigation<any>()
	const route = useRoute<any>()
	const insets = useSafeAreaInsets()

	const params = (route.params || {}) as {
		appointmentId?: string
		appointment_id?: string
		id?: string
		patientId?: string
		patient_id?: string
		patient?: { id?: string }
		doctor?: any
	}
	const appointmentId = params?.appointmentId ?? params?.appointment_id ?? params?.id ?? ''
	const routePatientId = params?.patient_id ?? params?.patientId ?? params?.patient?.id ?? ''

	// ── Data state ──
	const [appointment, setAppointment] = useState<any>(null)
	const [patient, setPatient] = useState<PatientDetails | null>(null)
	const [doctor, setDoctor] = useState<DocterDetails | null>(null)
	const [patientLoading, setPatientLoading] = useState(!!(routePatientId || appointmentId))
	const [appointmentFetchDone, setAppointmentFetchDone] = useState(false)

	const [treatmentHistory, setTreatmentHistory] = useState<TreatmentRecord[]>([])
	const [labReports, setLabReports] = useState<LaboratoryReportRecord[]>([])
	const [radReports, setRadReports] = useState<RadiologyReportRecord[]>([])
	const [ancillaryReports, setAncillaryReports] = useState<any[]>([])
	const [reportsLoading, setReportsLoading] = useState(false)

	const [latestVitals, setLatestVitals] = useState<Record<string, VitalRecord | null>>({})
	// Every reading of the last days: today's Notes-tab vitals card is built from these (latestVitals keeps one record per type).
	const [recentVitals, setRecentVitals] = useState<VitalRecord[]>([])
	// Until the recent readings are fetched, "vitals not recorded" is not known (and a failed fetch is shown, with a retry).
	const [recentLoad, setRecentLoad] = useState<RecentLoad>('loading')

	// ── UI state ──
	const [activeTab, setActiveTab] = useState<TabId>('today')
	const [phase, setPhase] = useState<Phase>('live')
	const [saving, setSaving] = useState(false)

	// ── Notes state ──
	const [notes, setNotes] = useState('')
	const [noteMode, setNoteMode] = useState<NoteMode>('type')
	// Nothing is chosen until the doctor picks one (a saved follow-up date comes back as it was chosen, see the load below).
	const [followUp, setFollowUp] = useState<FollowUpOption>('none')
	// The date of a 'custom' follow-up ('YYYY-MM-DD'), picked with the shared calendar.
	const [customFollowUp, setCustomFollowUp] = useState('')
	// What the doctor adds besides the notes. Kept on this screen; they go out as lines of the notes (see consultationRx.ts).
	const [meds, setMeds] = useState<RxMedicine[]>([])
	const [tests, setTests] = useState<RxTest[]>([])
	const [referral, setReferral] = useState<RxReferral | null>(null)
	const [referOpen, setReferOpen] = useState(false)
	const [menuOpen, setMenuOpen] = useState(false)
	// The look of the prescription card (colours, footer, validity) as the backend's settings have it.
	const look = usePrescriptionLook()
	// "Review & send" is showing the prescription as the patient will read it.
	const [reviewing, setReviewing] = useState(false)
	// The header's numbers are folded away (the page was scrolled).
	const [headerCompact, setHeaderCompact] = useState(false)
	const scrollRef = useRef<ScrollViewInstance>(null)

	// Scribble
	const sigRef = useRef<SignatureViewRef>(null)
	const [sketch, setSketch] = useState<string | null>(null)
	// What the canvas last reported, readable from any closure. The canvas answers asynchronously (through its
	// WebView), so a handler that reads the `sketch` state of an older render can miss the latest stroke.
	const sketchRef = useRef<string | null>(null)
	// Only read when the canvas mounts (changing it later would redraw the image on top of the live strokes).
	const [canvasSeed, setCanvasSeed] = useState('')
	// While a stroke is in progress the page must not scroll, or the gesture is taken from the canvas.
	const [scrollLocked, setScrollLocked] = useState(false)
	// The pen of the scribble pad (an index into PENS).
	const [pen, setPen] = useState(0)
	// Held from the tap on End until the flow finishes (the canvas read and the confirm dialog come before `saving`).
	const ending = useRef(false)
	const pendingCapture = useRef<((image: string | null) => void) | null>(null)
	// The treatment record once the notes were submitted. From then on the notes (typed text and the scribble)
	// are final: the server answers 409 to any edit, and this screen shows them read-only.
	const [submittedNotes, setSubmittedNotes] = useState<TreatmentRecord | null>(null)
	const locked = !!submittedNotes

	// Voice -- commented out along with the rest of the Voice mode (see the import note above)
	// const [isListening, setIsListening] = useState(false)
	// const [liveText, setLiveText] = useState('')
	// const [transcript, setTranscript] = useState('')
	// const [voiceDone, setVoiceDone] = useState(false)
	// const isListeningRef = useRef(false)
	// const pulseAnim = useRef(new Animated.Value(1)).current
	// const pulseLoop = useRef<Animated.CompositeAnimation | null>(null)

	// DICOM viewer
	const [dicomBase64, setDicomBase64] = useState<string | null>(null)
	const [dicomLoading, setDicomLoading] = useState(false)

	// ── Fetch appointment ──
	useEffect(() => {
		if (!appointmentId) return
		;(async () => {
			try {
				const response = (await ApiService.get(API_ENDPOINTS.APPOINTMENTS.GET_BY_ID(appointmentId))) as any
				const data = response?.data?.data || response?.data || response
				setAppointment(data)
				if (!doctor && data?.doctor) {
					setDoctor({
						name: data.doctor.name,
						degree: data.doctor.degree ?? '',
						specialization: data.doctor.speciality ?? data.doctor.specialty ?? '',
						clinicName: data.hospital?.name ?? '',
						clinicAddress: data.hospital?.address ?? '',
					})
				}
			} catch (err) {
				console.error('[ConsultationPage] failed to fetch appointment:', err)
			} finally {
				setAppointmentFetchDone(true)
			}
		})()
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [appointmentId])

	// ── Fetch patient ──
	const patientId = routePatientId || appointment?.patient?.id || ''
	useEffect(() => {
		if (!patientId) {
			// No patientId in the route params and none in the appointment either (or there was no
			// appointmentId to fetch one from at all) -- nothing left to wait on, so stop spinning.
			if (appointment || appointmentFetchDone || !appointmentId) setPatientLoading(false)
			return
		}
		;(async () => {
			setPatientLoading(true)
			try {
				const data = await patientService.getPatientDetails(patientId)
				setPatient(data)
			} catch (err: any) {
				console.error('[ConsultationPage] failed to fetch patient:', err)
			} finally {
				setPatientLoading(false)
			}
		})()
	}, [patientId, appointment])

	// ── Fetch treatment history + reports ──
	useEffect(() => {
		if (!patientId) return
		;(async () => {
			setReportsLoading(true)
			try {
				const [treatments, labs, rads, ancilsRes] = await Promise.all([
					patientService.getPatientTreatmentHistory(patientId),
					patientService.getPatientLaboratoryReports(patientId),
					patientService.getPatientRadiologyReports(patientId),
					ApiService.get(API_ENDPOINTS.PATIENT.REPORTS(patientId)).catch(() => ({ data: { data: [] } })),
				])
				setTreatmentHistory(treatments)
				setLabReports(labs)
				setRadReports(rads)
				const rawReports = (ancilsRes as any)?.data?.data ?? (ancilsRes as any)?.data ?? []
				setAncillaryReports(rawReports.filter((r: any) => r.report_type?.toLowerCase() === 'ancillary'))
			} catch (err) {
				console.error('[ConsultationPage] failed to fetch history/reports:', err)
			} finally {
				setReportsLoading(false)
			}
		})()
	}, [patientId])

	// ── Fetch latest vitals, and the recent readings behind the Notes tab's vitals card ──
	// A save can finish before these return: what the save put in state is newer, so it is kept over what was fetched.
	const loadRecentVitals = useCallback(async () => {
		if (!patientId) return
		setRecentLoad('loading')
		try {
			const recent = await getRecentVitals(patientId, TODAYS_VITALS_LOOKBACK_DAYS)
			setRecentVitals((previous) => {
				const known = new Set(previous.map((record) => record.id))
				return [...previous, ...recent.filter((record) => !known.has(record.id))]
			})
			setRecentLoad('ready')
		} catch (err) {
			console.error('[ConsultationPage] failed to fetch recent vitals:', err)
			setRecentLoad('error')
		}
	}, [patientId])

	useEffect(() => {
		if (!patientId) return
		;(async () => {
			try {
				const data = await getLatestVitals(patientId)
				setLatestVitals((previous) => ({ ...data, ...previous }))
			} catch (err) {
				console.error('[ConsultationPage] failed to fetch vitals:', err)
			}
		})()
		void loadRecentVitals()
	}, [patientId, loadRecentVitals])

	// The Notes tab's "Record vitals" save returns the records it created: they are added to the recent readings (the Notes card) and
	// replace the latest of their type (the Overview cards) at once, so what was just saved shows without another request.
	const applySavedVitals = useCallback((saved: VitalRecord[]) => {
		setRecentVitals((previous) => [...saved, ...previous])
		setLatestVitals((previous) => ({
			...previous,
			...Object.fromEntries(saved.map((record) => [record.vital_type, record])),
		}))
	}, [])

	// Recording vitals from the Notes tab: what is recorded today, the sheet's draft and the save.
	const vitals = useRecordVitals({
		patientId,
		recentVitals,
		recentLoad,
		onRetryRecent: loadRecentVitals,
		latestVitals,
		onSaved: applySavedVitals,
	})

	// ── Load existing treatment record for this appointment, if any, into the editor ──
	useEffect(() => {
		if (!appointmentId) return
		;(async () => {
			try {
				const existing = await treatmentService.getByAppointment(appointmentId)
				if (existing) {
					setNotes(existing.notes ?? '')
					if (existing.notes_submitted_at) {
						setSubmittedNotes(existing)
					}
					if (existing.follow_up_date) {
						// The preset that gives exactly this date, else the date itself as a custom one.
						const option = followUpOptionFor(existing.follow_up_date)
						setFollowUp(option)
						if (option === 'custom') setCustomFollowUp(existing.follow_up_date)
					}
				}
			} catch (err) {
				console.error('[ConsultationPage] failed to fetch existing treatment record:', err)
			}
		})()
	}, [appointmentId])

	// Notes already submitted when the screen opens: if the visit is not completed yet (the status update failed after
	// the notes went through), stay on the End button so it can finish the job; the notes are locked, so it only
	// retries the status change. A completed visit just offers "Back to home".
	useEffect(() => {
		if (!locked || !appointmentFetchDone) return
		const label = typeof appointment?.status === 'string' ? appointment.status : appointment?.status?.label
		setPhase(label === 'completed' ? 'sent' : 'live')
	}, [locked, appointmentFetchDone, appointment])

	// ── Voice mode (expo-speech-recognition) -- commented out for now: the native module isn't
	// available in Expo Go, and development is currently happening in Expo Go. Uncomment this
	// whole block, the import at the top of the file, the mode-switcher entry, and the render
	// block further down once a dev client is available.
	// useEffect(() => {
	// 	if (isListening) {
	// 		pulseLoop.current = Animated.loop(
	// 			Animated.sequence([
	// 				Animated.timing(pulseAnim, { toValue: 1.35, duration: 550, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
	// 				Animated.timing(pulseAnim, { toValue: 1, duration: 550, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
	// 			])
	// 		)
	// 		pulseLoop.current.start()
	// 	} else {
	// 		pulseLoop.current?.stop()
	// 		pulseAnim.setValue(1)
	// 	}
	// 	return () => pulseLoop.current?.stop()
	// }, [isListening])
	//
	// useSpeechRecognitionEvent('result', (event) => {
	// 	const first = event.results?.[0]
	// 	if (!first) return
	// 	if (!event.isFinal) {
	// 		setLiveText(first.transcript)
	// 	} else {
	// 		const chunk = first.transcript.trim()
	// 		if (chunk) {
	// 			setLiveText('')
	// 			setTranscript((t) => (t ? `${t} ${chunk}` : chunk))
	// 			setVoiceDone(true)
	// 		}
	// 	}
	// })
	// useSpeechRecognitionEvent('end', () => {
	// 	if (isListeningRef.current) {
	// 		setTimeout(() => {
	// 			if (isListeningRef.current) ExpoSpeechRecognitionModule.start({ lang: 'en-US', interimResults: true, continuous: false })
	// 		}, 250)
	// 	}
	// })
	// useSpeechRecognitionEvent('error', (event) => {
	// 	if (isListeningRef.current && ['no-speech', 'network', 'speech-timeout'].includes(event.error)) {
	// 		setTimeout(() => {
	// 			if (isListeningRef.current) ExpoSpeechRecognitionModule.start({ lang: 'en-US', interimResults: true, continuous: false })
	// 		}, 400)
	// 	}
	// })
	// useEffect(() => {
	// 	return () => {
	// 		isListeningRef.current = false
	// 		ExpoSpeechRecognitionModule.stop()
	// 	}
	// }, [])
	//
	// const startListening = async () => {
	// 	const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync()
	// 	if (!perm.granted) {
	// 		Toast.show({ type: 'error', text1: 'Microphone permission is needed to dictate' })
	// 		return
	// 	}
	// 	isListeningRef.current = true
	// 	setIsListening(true)
	// 	ExpoSpeechRecognitionModule.start({ lang: 'en-US', interimResults: true, continuous: false })
	// }
	// const stopListening = () => {
	// 	isListeningRef.current = false
	// 	setIsListening(false)
	// 	setLiveText('')
	// 	ExpoSpeechRecognitionModule.stop()
	// }
	// const toggleMic = () => (isListening ? stopListening() : startListening())
	// const insertVoiceIntoNotes = () => {
	// 	setNotes((n) => (n.trim() ? `${n.trim()}\n${transcript}` : transcript))
	// 	setTranscript('')
	// 	setVoiceDone(false)
	// }
	// const discardVoice = () => {
	// 	setTranscript('')
	// 	setVoiceDone(false)
	// }

	const switchNoteMode = (m: NoteMode) => {
		setNoteMode(m)
	}

	// The canvas (a WebView) only exists while Today's consultation is open on Scribble, and leaving it -- for Type, for
	// Past records, or for the preview -- throws the drawing away. While it is off screen, keep the last read of the
	// drawing as the seed the next canvas starts from, so coming back shows (and keeps submitting) what was drawn.
	const canvasVisible = activeTab === 'today' && !reviewing && !locked && noteMode === 'scribble'
	useEffect(() => {
		if (canvasVisible) return
		setCanvasSeed(sketchRef.current ?? '')
		setScrollLocked(false)
		// A new canvas starts with the first pen again.
		setPen(0)
	}, [canvasVisible, sketch])

	// ── DICOM ──
	const openDicomFromKey = async (s3Key?: string | null) => {
		setDicomLoading(true)
		try {
			if (s3Key) {
				// Plain fetch on purpose: this is a signed file link, not an API route, and ApiService would add our
				// Authorization header to a request for another host.
				const response = await fetch(s3Key)
				const blob = await response.blob()
				const reader = new FileReader()
				reader.onloadend = () => {
					const base64data = reader.result as string
					setDicomBase64(base64data.split(',')[1] || base64data)
				}
				reader.readAsDataURL(blob)
			} else {
				await loadSampleDicom()
			}
		} catch {
			await loadSampleDicom()
		} finally {
			setDicomLoading(false)
		}
	}
	const loadSampleDicom = async () => {
		try {
			const asset = Asset.fromModule(SAMPLE_DICOM_MODULE)
			await asset.downloadAsync()
			if (!asset.localUri) return
			const base64 = await FileSystem.readAsStringAsync(asset.localUri, {
				encoding: FileSystem.EncodingType.Base64,
			})
			setDicomBase64(base64)
		} catch (err) {
			console.error('[ConsultationPage] failed to load sample DICOM:', err)
		}
	}

	// ── Report tap ──
	const handleReportPress = (item: ReportItem) => {
		if (item.kind === 'radiology' && item.dicomKeys && item.dicomKeys.length > 0) {
			openDicomFromKey(item.dicomKeys[0])
			return
		}
		const url = buildS3Url(item.fileUrl)
		if (url) {
			openWebUrl(url).catch(() => Toast.show({ type: 'error', text1: 'Could not open this file' }))
			return
		}
		if (item.kind === 'radiology') {
			openDicomFromKey(null)
		}
	}

	// ── Save treatment record (notes, medicines, tests, referral and the follow-up date) ──

	const handleSketch = (image: string | null) => {
		sketchRef.current = image
		setSketch(image)
	}

	// Asks the canvas for its current drawing and waits for the answer, so the image that is submitted (and then
	// frozen) always includes the last stroke. With no canvas on screen, what it last reported is what counts; an
	// empty canvas means no drawing.
	// A canvas that does not answer is NOT treated as "no drawing": that would submit (and lock) the notes without the
	// handwriting. The caller stops and asks the doctor to try again.
	const captureSketch = () =>
		new Promise<{ image: string | null; timedOut: boolean }>((resolve) => {
			const canvas = sigRef.current
			if (!canvas) {
				resolve({ image: sketchRef.current, timedOut: false })
				return
			}
			const timer = setTimeout(() => {
				pendingCapture.current = null
				resolve({ image: null, timedOut: true })
			}, CANVAS_CAPTURE_TIMEOUT_MS)
			pendingCapture.current = (image) => {
				clearTimeout(timer)
				resolve({ image, timedOut: false })
			}
			canvas.readSignature()
		})

	const saveTreatmentRecord = async (sketchImage: string | null): Promise<TreatmentRecord | null> => {
		if (!appointmentId) return null
		const followUpDate = followUpIso(followUp, customFollowUp) ?? undefined
		// The medicines and tests go as data: the server keeps them as rows and draws them on the prescription page. The referral has no
		// place of its own: it is only a line of the notes.
		const composed = composeRxNotes({ notes, referral })
		if (sketchImage || composed || meds.length || tests.length) {
			// Notes (the scribble as an image, typed text, or both) and the prescription go to the server in one request, and that
			// submission is final. The server draws them onto the prescription page.
			const record = await treatmentService.submitNotes(appointmentId, {
				sketchDataUrl: sketchImage,
				notes: composed || undefined,
				follow_up_date: followUpDate,
				prescription: buildPrescription(meds, tests),
			})
			setSubmittedNotes(record)
			return record
		}
		// No notes at all (just a follow-up date): nothing to lock. No date either: nothing to save.
		if (followUpDate) await treatmentService.save(appointmentId, { follow_up_date: followUpDate })
		return null
	}

	// The notes image link is signed and short-lived: when it has expired, ask the server for a fresh one.
	const refreshSubmittedNotes = async (): Promise<boolean> => {
		if (!appointmentId) return false
		try {
			const fresh = await treatmentService.getByAppointment(appointmentId)
			if (!fresh?.notes_submitted_at) return false
			setSubmittedNotes(fresh)
			return true
		} catch {
			// The image card offers "Tap to retry".
			return false
		}
	}

	const refreshTreatmentHistory = async () => {
		if (!patientId) return
		try {
			setTreatmentHistory(await patientService.getPatientTreatmentHistory(patientId))
		} catch {
			// Keep what is shown; the image card offers "Tap to retry".
		}
	}

	const confirmSubmit = () =>
		new Promise<boolean>((resolve) => {
			showStatusModal({
				status: 'info',
				title: 'Submit your notes?',
				description: `Once submitted, your notes can’t be edited. ${patient?.name?.split(' ')[0] || 'The patient'} will be able to see them.`,
				submitText: 'Submit',
				onSubmit: () => resolve(true),
				cancelText: 'Keep editing',
				onCancel: () => resolve(false),
			})
		})

	// Ending the consultation marks the visit completed. Until then the patient's app still shows it as an
	// upcoming booking and never opens the visit summary with the doctor's notes and prescription. Re-sending the
	// status the appointment already has is a no-op on the server, so a retry is safe.
	const completeAppointment = async () => {
		if (!appointmentId) return
		await updateAppointmentsStatus(appointmentId, await getStatusIdByLabel('completed'))
	}

	// The doctor's landing page (Home), where today's list refreshes without the patient just seen.
	const goToDoctorHome = () => navigation.navigate(ROUTES.MAIN.TABS, { screen: ROUTES.MAIN.HOME })

	// Ends the consultation: submits the notes (final) and marks the visit completed. The doctor STAYS on this screen, now read-only (the
	// saved summary and the sent prescription), and leaves with the back button or "Back to home" when they choose.
	const endConsultation = async () => {
		// Notes already submitted (this is a retry after the visit could not be completed): nothing to read or ask.
		let finalSketch: string | null = null
		if (!locked) {
			// A custom follow-up needs its date: sending without it would silently send no follow-up at all.
			if (followUp === 'custom' && !customFollowUp) {
				Toast.show({ type: 'error', text1: 'Pick the follow-up date, or choose another follow-up.' })
				return
			}
			// Read the canvas as it is right now, then ask: submitting the notes is final.
			const captured = await captureSketch()
			if (captured.timedOut) {
				Toast.show({ type: 'error', text1: 'Couldn’t read your handwriting from the pad. Please try again.' })
				return
			}
			finalSketch = captured.image
			const hasNotes = !!(finalSketch || composeRxNotes({ notes, referral }) || meds.length || tests.length)
			if (hasNotes && !(await confirmSubmit())) return
		}
		setSaving(true)
		let notesDone = locked
		let saved: TreatmentRecord | null = null
		try {
			if (!locked) {
				try {
					saved = await saveTreatmentRecord(finalSketch)
				} catch (err: any) {
					// 409: the notes were already submitted (another device, or a double tap). Carry on and finish.
					if (!(err?.response?.status === 409 && (await refreshSubmittedNotes()))) throw err
				}
				notesDone = true
			}
			await completeAppointment()
			setPhase('sent')
			// Say what was actually saved: the handwritten prescription is confirmed by the server returning its link.
			const firstName = patient?.name?.split(' ')[0] || 'the patient'
			Toast.show({
				type: 'success',
				text1: saved?.notes_image_url
					? `Consultation ended · handwritten prescription saved for ${firstName}`
					: `Consultation ended · notes shared with ${firstName}`,
			})
			// Out of the preview and back to the top, to the saved summary.
			setReviewing(false)
			setActiveTab('today')
			scrollRef.current?.scrollTo({ y: 0, animated: false })
		} catch (err: any) {
			showStatusModal({
				status: 'error',
				title: 'Something went wrong',
				description: notesDone
					? err?.response?.data?.message ||
						'Notes saved, but the visit could not be marked completed. Tap again to retry.'
					: err?.response?.data?.message || 'Failed to save consultation notes',
				submitText: 'OK',
			})
		} finally {
			setSaving(false)
		}
	}

	const handlePrimaryPress = async () => {
		if (saving || ending.current) return
		if (phase === 'live') {
			ending.current = true
			try {
				await endConsultation()
			} finally {
				ending.current = false
			}
			return
		}
		goToDoctorHome()
	}

	// The prescription page the doctor writes on: the fixed format, filled from what is known about this visit.
	const visitDay = parseDateOnly(appointment?.appointment_date, { ignoreTime: false }) ?? new Date()
	const ageSex = [
		patient?.age ? `${patient.age} yrs` : '',
		patient?.gender ? patient.gender.trim().charAt(0).toUpperCase() : '',
	]
		.filter(Boolean)
		.join(', ')
	const patientLine = [patient?.name, ageSex].filter(Boolean).join(' · ')
	const dateLabel = formatFullDate(visitDay)
	const paperProps = {
		clinicName: doctor?.clinicName || appointment?.hospital?.name || 'KarolaHealth',
		doctorName: doctor?.name ?? '',
		qualifications: doctor?.degree || null,
		designation: doctor?.specialization || null,
		patientLine,
		dateLabel,
		look,
	}

	// What the bottom button does: Review & send -> (the preview) Sign & send. Once the notes are locked only the visit's status is left.
	const primaryLabel =
		phase === 'sent'
			? 'Back to home'
			: locked
				? 'Mark visit completed'
				: reviewing
					? 'Sign & send'
					: 'Review & send'

	const openReview = () => {
		setActiveTab('today')
		setReviewing(true)
		scrollRef.current?.scrollTo({ y: 0, animated: false })
	}

	const handleBottomPress = () => {
		if (saving || ending.current) return
		if (phase === 'live' && !locked && !reviewing) {
			openReview()
			return
		}
		void handlePrimaryPress()
	}

	// ── Derived: header ──
	const avatarUri = resolveAvatar(patient)
	const modeLabel = isVideoMode(appointment?.appointment_mode) ? 'Video' : 'In-clinic'
	const timeLabel = formatTime12h(appointment?.start_time)
	const bloodGroup = patient?.blood_group || '--'
	// Weight and height are taken at every visit: today's reading is shown, the profile's is the fallback.
	const { weightKg, heightCm } = bodyMetrics(todaysVitals(recentVitals).values, patient ?? {}, latestVitals)
	const weightLabel = weightKg ? String(weightKg) : '--'
	const bmi = computeBmi(heightCm ? String(heightCm) : null, weightKg ? String(weightKg) : null) ?? '--'
	const visitsLabel = treatmentHistory.length > 0 ? ordinal(treatmentHistory.length + 1) : '1st'
	const headerSubtitle =
		locked && appointment?.appointment_date
			? `Completed · ${dateLabelOf(appointment.appointment_date)} ${appointment.appointment_date.slice(0, 4)} · ${modeLabel}`
			: `${modeLabel}${timeLabel ? ` · ${timeLabel}` : ''}`

	// ── Derived: reason for visit ──
	const preIntake = appointment?.pre_intake || {}
	const reasonText: string = preIntake?.symptoms || appointment?.symptoms || ''
	const reasonTags: string[] = [
		preIntake?.duration || appointment?.duration,
		humanizeSeverity(preIntake?.severity || appointment?.severity),
	].filter(Boolean)

	// ── Derived: medical summary ──
	const lifestyle = [
		patient?.smoking_status ? `${patient.smoking_status} smoker` : '',
		patient?.occupation,
		patient?.activity_level ? `${patient.activity_level} activity` : '',
	]
		.filter(Boolean)
		.join(' · ')

	// ── Derived: reports ──
	const reportItems: ReportItem[] = useMemo(() => {
		const items = [
			...labReports.map(labToReportItem),
			...radReports.map(radToReportItem),
			...ancillaryReports.map(ancillaryToReportItem),
		]
		return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
	}, [labReports, radReports, ancillaryReports])

	const hba1cSeries = useMemo(() => extractHbA1cSeries(labReports), [labReports])

	// ── Loading / not-found ──
	if (patientLoading) {
		return (
			<View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
				<View style={{ paddingHorizontal: 16, gap: 12 }}>
					<AppSkeleton width={44} height={44} borderRadius={12} />
					<AppSkeleton width="70%" height={20} />
					<AppSkeleton width="100%" height={90} borderRadius={14} />
					<AppSkeleton width="100%" height={140} borderRadius={14} />
					<AppSkeleton width="100%" height={140} borderRadius={14} />
				</View>
			</View>
		)
	}
	if (!patient) {
		return (
			<View style={[styles.screen, styles.centerContent]}>
				<MaterialCommunityIcons name="alert-circle-outline" size={44} color={APP_COLORS.danger} />
				<Text style={{ marginTop: 12, color: APP_COLORS.danger, textAlign: 'center' }}>Patient not found</Text>
				<TouchableOpacity onPress={() => navigation.goBack()} style={styles.goBackBtn}>
					<Text style={styles.goBackBtnText}>Go back</Text>
				</TouchableOpacity>
			</View>
		)
	}

	const showToday = activeTab === 'today'
	const showPreview = showToday && reviewing && !locked

	return (
		<View style={styles.screen}>
			<ConsultationHeader
				topInset={insets.top}
				subtitle={headerSubtitle}
				live={phase === 'live' && !locked}
				onBack={() => navigation.goBack()}
				onMore={() => setMenuOpen(true)}
				name={patient.name ?? ''}
				avatarUri={avatarUri}
				meta={[
					patient.age ? `${patient.age} yrs` : '',
					patient.gender ?? '',
					patient.patient_public_id ? `ID ${bookingRef(patient.patient_public_id)}` : '',
				]
					.filter(Boolean)
					.join(' · ')}
				allergies={patient.allergies ?? []}
				stats={[
					{ label: 'Blood', value: bloodGroup },
					{ label: 'Weight', value: weightLabel !== '--' ? `${weightLabel} kg` : '--' },
					{ label: 'BMI', value: bmi },
					{ label: 'Visits', value: visitsLabel },
				]}
				compact={headerCompact}
			/>

			{/* ── Content ── */}
			<ScrollView
				ref={scrollRef}
				style={{ flex: 1 }}
				contentContainerStyle={styles.content}
				keyboardShouldPersistTaps="handled"
				scrollEnabled={!scrollLocked}
				stickyHeaderIndices={[locked ? 1 : 0]}
				scrollEventThrottle={32}
				onScroll={(event) => {
					// Folds the numbers away once scrolled. Two thresholds, so the header's own change in height cannot flip it back.
					const y = event.nativeEvent.contentOffset.y
					setHeaderCompact((compact) => (compact ? y > 8 : y > 72))
				}}
			>
				{locked && (
					<View style={styles.lockBanner} accessibilityRole="summary">
						<View style={styles.lockBannerText}>
							<Text style={styles.lockBannerTitle}>
								{submittedNotes?.notes_submitted_at
									? `Saved & locked · ${formatSavedAt(submittedNotes.notes_submitted_at)}`
									: 'Notes submitted'}
							</Text>
							<Text style={styles.lockBannerSub}>
								Saved notes can’t be edited. They’re time-stamped and shared with the patient.
							</Text>
						</View>
					</View>
				)}

				{/* Sticky: the tabs stay under the header while the page scrolls. The wrapper paints the page colour edge to edge. */}
				<View style={styles.tabsWrap}>
					<TrackSwitch<TabId>
						options={[
							{ value: 'today', label: locked ? 'Summary' : 'Today’s consultation' },
							{ value: 'past', label: 'Past records' },
						]}
						value={activeTab}
						onChange={setActiveTab}
						trackColor={APP_COLORS.mint}
						height={40}
						radius={9}
						fontSize={14}
						idleColor={PRIMARY}
						tabs
						accessibilityLabel="Patient file"
					/>
				</View>

				{activeTab === 'past' && (
					<PastRecordsTab
						patientId={patientId}
						loading={reportsLoading}
						treatments={treatmentHistory}
						reports={reportItems}
						hba1c={hba1cSeries}
						formatDate={formatDate}
						onReportPress={(id) => {
							const item = reportItems.find((r) => r.id === id)
							if (item) handleReportPress(item)
						}}
						onNotesExpired={refreshTreatmentHistory}
						opening={dicomLoading}
					/>
				)}

				{showPreview && (
					<RxPreview
						clinicName={paperProps.clinicName}
						doctorName={paperProps.doctorName}
						qualifications={paperProps.qualifications}
						designation={paperProps.designation}
						patientLine={patientLine}
						dateLabel={dateLabel}
						meds={meds}
						tests={tests}
						referral={referral}
						notes={notes}
						sketch={sketch}
						followUp={followUpLine(followUp, customFollowUp)}
						look={look}
					/>
				)}

				{showToday && !showPreview && (
					<View style={styles.stack}>
						{!!appointment?.is_free_followup && (
							<AppInfoBanner
								tone="success"
								title="Free follow-up"
								subtitle="This visit follows an earlier one with you at this clinic. No fee to collect."
							/>
						)}
						{!!appointment?.referral?.referring_doctor?.name && (
							<AppInfoBanner
								tone="info"
								title={`Referred by ${drName(appointment.referral.referring_doctor.name)}`}
								subtitle={
									appointment.referral.notes || 'This patient was referred to you for this visit.'
								}
							/>
						)}
						{!locked && (
							<VisitOverview
								reasonText={reasonText}
								reasonTags={reasonTags}
								conditions={patient.chronic_diseases ?? []}
								medicines={asList(patient.current_medications)}
								familyHistory={asText(patient.family_history)}
								lifestyle={lifestyle}
							/>
						)}

						<VitalsNotesCard {...vitals.recorded} readOnly={locked} onRecord={vitals.openSheet} />

						{locked && (
							<AppSoftCard radius={14} padding={14} style={{ gap: 8 }}>
								<View style={styles.lockedRow}>
									<Text style={styles.sectionTitle}>Doctor’s notes</Text>
									<Text style={styles.lockedWhen}>
										{submittedNotes?.notes_submitted_at
											? `Saved ${formatSavedAt(submittedNotes.notes_submitted_at)}`
											: 'Submitted'}
									</Text>
								</View>
								{/* The page already carries the typed notes; the text alone is shown only when there is no page. */}
								{!!submittedNotes?.notes?.trim() && !submittedNotes?.notes_image_url && (
									<Text style={styles.notesPreviewText}>{submittedNotes.notes}</Text>
								)}
								{!!submittedNotes?.notes_image_url && (
									<ConsultationNotesImage
										uri={submittedNotes.notes_image_url}
										onExpired={refreshSubmittedNotes}
									/>
								)}
							</AppSoftCard>
						)}

						{!locked && (
							<AppSoftCard radius={14} padding={14} style={{ gap: 12 }}>
								<View style={styles.rowBetween}>
									<Text style={styles.sectionTitle}>Clinical notes</Text>
								</View>

								{/* Voice dictation is commented out for now: see the import note at the top of this file. */}
								<TrackSwitch<NoteMode>
									options={[
										{ value: 'type', label: 'Type', icon: 'format-text' },
										{ value: 'scribble', label: 'Scribble', icon: 'draw-pen' },
									]}
									value={noteMode}
									onChange={switchNoteMode}
									trackColor={APP_COLORS.neutralBg}
									height={40}
									radius={9}
									fontSize={13}
									accessibilityLabel="How to write the notes"
								/>

								{noteMode === 'type' && (
									<TextInput
										value={notes}
										onChangeText={setNotes}
										placeholder="Findings, advice, what you discussed"
										placeholderTextColor={INK_MUTED}
										multiline
										accessibilityLabel="Clinical notes"
										style={styles.notesInput}
									/>
								)}

								{noteMode === 'scribble' && (
									<View style={{ gap: 8 }}>
										<PrescriptionPaper {...paperProps}>
											{(body) => (
												<SignatureCanvas
													ref={sigRef}
													onOK={(sig) => {
														handleSketch(sig)
														pendingCapture.current?.(sig)
														pendingCapture.current = null
													}}
													onEmpty={() => {
														// An empty pad is "no drawing": everything was undone or cleared, so whatever was read
														// before must not be submitted.
														handleSketch(null)
														pendingCapture.current?.(null)
														pendingCapture.current = null
													}}
													onBegin={() => setScrollLocked(true)}
													onEnd={() => {
														setScrollLocked(false)
														sigRef.current?.readSignature()
													}}
													webviewProps={{ nestedScrollEnabled: true }}
													descriptionText=""
													clearText=""
													confirmText=""
													webStyle=".m-signature-pad{box-shadow:none;border:none}.m-signature-pad--body{border:none}.m-signature-pad--footer{display:none}body{background:#FFFFFF;margin:0;padding:0}"
													penColor="#12373E"
													minWidth={2}
													maxWidth={3}
													style={{ width: body.width, height: body.height }}
													backgroundColor="#FFFFFF"
													autoClear={false}
													dataURL={canvasSeed}
												/>
											)}
										</PrescriptionPaper>
										<View style={styles.toolRow}>
											{PENS.map((p, i) => (
												<TouchableOpacity
													key={p.color}
													onPress={() => {
														setPen(i)
														sigRef.current?.changePenColor(p.color)
													}}
													style={[styles.penBtn, i === pen && styles.penBtnOn]}
													accessibilityRole="radio"
													accessibilityState={{ selected: i === pen }}
													accessibilityLabel={p.label}
												>
													<View style={[styles.penDot, { backgroundColor: p.color }]} />
												</TouchableOpacity>
											))}
											<View style={{ flex: 1 }} />
											<TouchableOpacity
												onPress={() => {
													sigRef.current?.undo()
													sigRef.current?.readSignature()
												}}
												style={styles.canvasToolBtn}
												accessibilityLabel="Undo the last stroke"
											>
												<MaterialCommunityIcons name="undo" size={18} color={INK} />
											</TouchableOpacity>
											<TouchableOpacity
												onPress={() => {
													sigRef.current?.clearSignature()
													// A cleared canvas must not still be submitted as the notes.
													handleSketch(null)
												}}
												style={styles.canvasClearBtn}
											>
												<Text style={styles.canvasClearBtnText}>Clear</Text>
											</TouchableOpacity>
										</View>
										<TouchableOpacity
											disabled={!sketch}
											onPress={() => {
												// Keep the drawing on the pad: wiping it while the old image stays attached would make the
												// next stroke silently replace it. Only "Clear" removes a drawing.
												sigRef.current?.readSignature()
											}}
											style={[styles.saveSketchBtn, !sketch && { opacity: 0.5 }]}
										>
											<Text style={styles.saveSketchBtnText}>Save as sketch</Text>
										</TouchableOpacity>
									</View>
								)}

								{noteMode !== 'type' && !!notes.trim() && (
									<View style={styles.notesPreview}>
										<View style={styles.rowBetween}>
											<Text style={styles.summaryLabel}>NOTES SO FAR</Text>
											<TouchableOpacity onPress={() => setNoteMode('type')}>
												<Text style={styles.editAsTextLink}>Edit as text</Text>
											</TouchableOpacity>
										</View>
										<Text style={styles.notesPreviewText}>{notes}</Text>
									</View>
								)}

								{!!sketch && (
									<View style={styles.sketchRow}>
										<MaterialCommunityIcons
											name="image-outline"
											size={20}
											color={APP_COLORS.mintAccent}
										/>
										<Text style={styles.sketchRowText}>Sketch attached to notes</Text>
										<TouchableOpacity
											onPress={() => handleSketch(null)}
											accessibilityLabel="Remove sketch"
										>
											<MaterialCommunityIcons name="close" size={18} color={INK_MUTED} />
										</TouchableOpacity>
									</View>
								)}
							</AppSoftCard>
						)}

						{!locked && <MedicinesCard meds={meds} onChange={setMeds} />}
						{!locked && <TestsCard tests={tests} onChange={setTests} />}
						{!locked && (
							<ReferralBlock
								referral={referral}
								onOpen={() => setReferOpen(true)}
								onRemove={() => setReferral(null)}
							/>
						)}
						<FollowUpCard
							value={followUp}
							onChange={setFollowUp}
							customDate={customFollowUp}
							onCustomDateChange={setCustomFollowUp}
							disabled={locked}
						/>
					</View>
				)}
			</ScrollView>

			{/* ── Bottom action bar ── */}
			<View style={[styles.footer, { paddingBottom: Math.max(20, insets.bottom + 8) }]}>
				{phase === 'sent' && (
					<View style={styles.sentBanner}>
						<MaterialCommunityIcons name="check-circle" size={18} color={APP_COLORS.success} />
						<Text style={styles.sentBannerText}>
							Consultation notes shared with {patient.name?.split(' ')[0]}
						</Text>
					</View>
				)}
				<View style={{ flexDirection: 'row', gap: 8 }}>
					{phase !== 'sent' && !locked && reviewing && (
						<TouchableOpacity style={styles.editBtn} onPress={() => setReviewing(false)} disabled={saving}>
							<Text style={styles.editBtnText}>Edit</Text>
						</TouchableOpacity>
					)}
					{phase !== 'sent' && !locked && !reviewing && activeTab !== 'today' && (
						<TouchableOpacity style={styles.secondaryBtn} onPress={() => setActiveTab('today')}>
							<MaterialCommunityIcons name="note-edit-outline" size={18} color={PRIMARY} />
							<Text style={styles.secondaryBtnText}>Notes</Text>
						</TouchableOpacity>
					)}
					<TouchableOpacity style={styles.primaryBtn} onPress={handleBottomPress} disabled={saving}>
						{saving ? (
							<ActivityIndicator color="#FFFFFF" />
						) : (
							<Text style={styles.primaryBtnText}>{primaryLabel}</Text>
						)}
					</TouchableOpacity>
				</View>
			</View>

			{/* ── Record vitals (opened from the Today tab's Vitals card) ── */}
			<RecordVitalsSheet
				visible={vitals.sheet.visible}
				patientName={patient?.name ?? ''}
				initial={vitals.sheet.initial}
				ranges={vitals.sheet.ranges}
				saving={vitals.sheet.saving}
				onClose={vitals.sheet.close}
				onSave={vitals.sheet.save}
			/>

			{/* ── More menu and the refer sheet ── */}
			<ConsultationMenu
				visible={menuOpen}
				onClose={() => setMenuOpen(false)}
				topInset={insets.top}
				canRefer={phase !== 'sent' && !locked}
				hasReferral={!!referral}
				onRefer={() => {
					setActiveTab('today')
					setReviewing(false)
					setReferOpen(true)
				}}
			/>
			{/* The referral is kept on this screen and goes out as a line of the prescription: no referral record is made (that would close the visit as Referred). */}
			<DoctorActionSheet
				visible={referOpen}
				title="Refer to another doctor"
				subtitle="Choose who should see the patient."
				pickDoctor
				notice="Sent to the patient and the other doctor now, and added to the prescription."
				confirmLabel="Select a doctor"
				pickedConfirmLabel={(d) => `Refer to ${d.name}`}
				successTitle={(d) => (d ? `Referred to ${d.name}` : 'Referral sent')}
				onConfirm={async ({ message, doctor }): Promise<SheetResult> => {
					if (!doctor) return { ok: false, error: 'Pick a doctor first.' }
					if (!appointmentId) return { ok: false, error: 'This visit could not be found. Please try again.' }
					// The referral is made now (the same request as the Schedule's Refer): the patient is told, and the other doctor sees
					// who referred. A failure is shown in the sheet, so the doctor knows it was not sent.
					try {
						await createReferral({
							appointment_id: appointmentId,
							referred_doctor_id: doctor.id,
							notes: message || undefined,
						})
					} catch (err: any) {
						// 409: this visit is already referred to that doctor: carry on with it.
						if (err?.response?.status !== 409) {
							return {
								ok: false,
								error: sheetErrorMessage(err, 'Failed to send the referral. Please try again.'),
							}
						}
					}
					setReferral({ doctor, note: message, sent: true })
					return { ok: true }
				}}
				onClose={() => setReferOpen(false)}
			/>

			{/* ── DICOM expanded modal ── */}
			<Modal visible={!!dicomBase64} animationType="slide" onRequestClose={() => setDicomBase64(null)}>
				<View style={styles.dicomModal}>
					<View style={[styles.dicomModalHeader, { paddingTop: insets.top + 8 }]}>
						<Text style={styles.dicomModalTitle}>Radiology image</Text>
						<TouchableOpacity onPress={() => setDicomBase64(null)}>
							<MaterialCommunityIcons name="close" size={22} color="#FFFFFF" />
						</TouchableOpacity>
					</View>
					<View style={{ flex: 1 }}>
						<DicomViewer base64Data={dicomBase64} fullScreen />
					</View>
				</View>
			</Modal>
		</View>
	)
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
	doctorOnly: {
		flex: 1,
		alignItems: 'center',
		justifyContent: 'center',
		gap: 10,
		padding: 32,
		backgroundColor: APP_COLORS.pageBg,
	},
	doctorOnlyTitle: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: APP_COLORS.ink, textAlign: 'center' },
	doctorOnlyText: { fontSize: 14, lineHeight: 20, color: APP_COLORS.inkMuted, textAlign: 'center' },
	doctorOnlyButton: {
		marginTop: 8,
		minHeight: 44,
		paddingHorizontal: 24,
		borderRadius: 12,
		backgroundColor: APP_COLORS.primary,
		alignItems: 'center',
		justifyContent: 'center',
	},
	doctorOnlyButtonText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
	screen: { flex: 1, backgroundColor: PAGE_BG },
	centerContent: { alignItems: 'center', justifyContent: 'center', padding: 24 },
	goBackBtn: {
		marginTop: 20,
		height: 44,
		paddingHorizontal: 20,
		borderRadius: 10,
		backgroundColor: PRIMARY,
		alignItems: 'center',
		justifyContent: 'center',
	},
	goBackBtnText: { color: '#FFFFFF', fontWeight: '700' },

	content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, gap: 14 },
	stack: { gap: 14 },
	// The sticky tab bar: wider than the content so cards scrolling under it do not show at the sides.
	tabsWrap: { marginHorizontal: -16, paddingHorizontal: 16, paddingBottom: 2, backgroundColor: PAGE_BG },
	lockBanner: {
		padding: 12,
		borderRadius: 12,
		backgroundColor: APP_COLORS.mint,
		flexDirection: 'row',
		gap: 10,
	},
	lockBannerText: { flex: 1, minWidth: 0, gap: 2 },
	lockBannerTitle: { fontSize: 14, lineHeight: 19, fontWeight: '700', color: INK },
	lockBannerSub: { fontSize: 12, lineHeight: 17, color: INK_MUTED },

	sectionTitle: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: INK },
	rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },

	notesInput: {
		minHeight: 174,
		paddingHorizontal: 12,
		paddingVertical: 10,
		borderWidth: 1,
		borderColor: APP_COLORS.border,
		borderRadius: 10,
		backgroundColor: '#FFFFFF',
		color: INK,
		fontSize: 15,
		lineHeight: 22,
		textAlignVertical: 'top',
	},
	toolRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
	penBtn: {
		width: 44,
		height: 44,
		borderRadius: 9999,
		borderWidth: 2,
		borderColor: DIVIDER,
		backgroundColor: '#FFFFFF',
		alignItems: 'center',
		justifyContent: 'center',
	},
	penBtnOn: { borderColor: PRIMARY },
	penDot: { width: 20, height: 20, borderRadius: 9999 },
	canvasToolBtn: {
		width: 44,
		height: 44,
		borderRadius: 10,
		borderWidth: 1,
		borderColor: DIVIDER,
		backgroundColor: '#FFFFFF',
		alignItems: 'center',
		justifyContent: 'center',
	},
	canvasClearBtn: {
		height: 44,
		paddingHorizontal: 14,
		borderRadius: 10,
		borderWidth: 1,
		borderColor: DIVIDER,
		backgroundColor: '#FFFFFF',
		alignItems: 'center',
		justifyContent: 'center',
	},
	canvasClearBtnText: { fontSize: 13, fontWeight: '700', color: INK },
	saveSketchBtn: {
		height: 44,
		borderRadius: 10,
		borderWidth: 1.5,
		borderColor: PRIMARY,
		alignItems: 'center',
		justifyContent: 'center',
	},
	saveSketchBtnText: { fontSize: 13, fontWeight: '700', color: PRIMARY },

	notesPreview: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: PAGE_BG, gap: 4 },
	summaryLabel: { fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 0.6, color: INK_MUTED },
	editAsTextLink: { fontSize: 12, fontWeight: '700', color: PRIMARY },
	notesPreviewText: { fontSize: 14, lineHeight: 20, color: INK },
	lockedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
	lockedWhen: { fontSize: 12, fontWeight: '600', color: INK_MUTED },

	sketchRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 10,
		padding: 8,
		borderRadius: 10,
		borderWidth: 1,
		borderStyle: 'dashed',
		borderColor: APP_COLORS.mintAccent,
	},
	sketchRowText: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '700', color: INK },

	footer: {
		paddingHorizontal: 16,
		paddingTop: 12,
		backgroundColor: '#FFFFFF',
		borderTopWidth: 1,
		borderTopColor: DIVIDER,
		gap: 8,
		shadowColor: APP_COLORS.shadow,
		shadowOffset: { width: 0, height: -6 },
		shadowOpacity: 0.08,
		shadowRadius: 10,
		elevation: 8,
	},
	sentBanner: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
		padding: 8,
		borderRadius: 10,
		backgroundColor: APP_COLORS.successBg,
	},
	sentBannerText: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: APP_COLORS.success },
	editBtn: {
		height: 52,
		paddingHorizontal: 18,
		borderRadius: 12,
		borderWidth: 1.5,
		borderColor: DIVIDER,
		backgroundColor: '#FFFFFF',
		alignItems: 'center',
		justifyContent: 'center',
	},
	editBtnText: { fontSize: 15, fontWeight: '800', color: INK },
	secondaryBtn: {
		height: 52,
		paddingHorizontal: 14,
		borderRadius: 12,
		borderWidth: 1.5,
		borderColor: PRIMARY,
		backgroundColor: '#FFFFFF',
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'center',
		gap: 6,
	},
	secondaryBtnText: { fontSize: 14, fontWeight: '700', color: PRIMARY },
	primaryBtn: {
		flex: 1,
		height: 52,
		borderRadius: 12,
		backgroundColor: PRIMARY,
		alignItems: 'center',
		justifyContent: 'center',
	},
	primaryBtnText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },

	dicomModal: { flex: 1, backgroundColor: '#000000' },
	dicomModalHeader: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		paddingHorizontal: 16,
		paddingBottom: 12,
		backgroundColor: INK,
	},
	dicomModalTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
})
