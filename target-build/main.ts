//  PipMind v2.72.6 MakeCode Python — bug fixes; hardware unverified.
//  TPBot-only release; speed preference saving and browser cleanup retained.
//  Python conversion and bridge-native compilation are separate from direct CLI Python build.
//  Core, datalogger and browser BLE UART required; microphone not sampled.
//  v2.26 EXPERIMENT: 10cm distance gates throughout obstacle clearance.
//  HIGHER COLLISION RISK. No side/rear clearance or guaranteed stopping gap.
//  Sensor validity, target acquisition ranges and non-distance recovery limits remain.
//  PipMind v2.72.6 - micro:bit V2 + standard ELECFREAKS TPBot (V1 protocol; not Edu/Pro).
//  Explicit start: 5-second countdown, one scan, then movement. No boot auto-start.
//  A start/stop; A+B stop/cancel; B shows fixed AUTO level 5; other modes cycle;
//  Stopped logo: short release selects personality; >=1200ms release toggles quiet mode.
//  Blocked escape: up to TWENTY actual short reverse bursts with checked turns.
//  Show route letter, then wait 750ms before an eligible retry; retain 200ms pre-reverse checks.
//  Experimental WATCH collector remains UNTRAINED / NO_CONTROL. Existing AI remains active.
//  Compass removed: recovery uses existing bounded sonar/timed route checks.
//  After twenty failed attempts: stopped + flashing ORANGE hazards; no twenty-first try.
//  Missing sonar, <=10cm emergencies, user stops and unsafe turns stop earlier.
//  Rear/side/cliff space is NOT sensed. Supervise on a clear, enclosed floor.
//  Following gap remains 10cm / restart 18cm. These are not stopping guarantees.
//  CYAN = active AI assistance; PURPLE = following; BLUE = routine recovery.
//  No trained model installed; early warning is a sonar-trend rule.
//  Sensors/scan logs buffer in RAM while moving and flush when safely parked.
//  Stop and wait for pending logs to save before power-off; flash is finite.
//  Standard TPBot V1 protocol subset (no external extension dependency):
//  TPBot V1 protocol reference: reference/tpbot-official/V1.ts (MIT).
//  Speaker disabled; horn removed.
//  Microphone remains unused.
music.setVolume(0)
music.setBuiltInSpeakerEnabled(false)
class RGBLights {
    static RGB_R: number
    private ___RGB_R_is_set: boolean
    private ___RGB_R: number
    get RGB_R(): number {
        return this.___RGB_R_is_set ? this.___RGB_R : RGBLights.RGB_R
    }
    set RGB_R(value: number) {
        this.___RGB_R_is_set = true
        this.___RGB_R = value
    }
    
    static RGB_L: number
    private ___RGB_L_is_set: boolean
    private ___RGB_L: number
    get RGB_L(): number {
        return this.___RGB_L_is_set ? this.___RGB_L : RGBLights.RGB_L
    }
    set RGB_L(value: number) {
        this.___RGB_L_is_set = true
        this.___RGB_L = value
    }
    
    static UNUSED: number
    private ___UNUSED_is_set: boolean
    private ___UNUSED: number
    get UNUSED(): number {
        return this.___UNUSED_is_set ? this.___UNUSED : RGBLights.UNUSED
    }
    set UNUSED(value: number) {
        this.___UNUSED_is_set = true
        this.___UNUSED = value
    }
    
    static ALL: number
    private ___ALL_is_set: boolean
    private ___ALL: number
    get ALL(): number {
        return this.___ALL_is_set ? this.___ALL : RGBLights.ALL
    }
    set ALL(value: number) {
        this.___ALL_is_set = true
        this.___ALL = value
    }
    
    public static __initRGBLights() {
        RGBLights.RGB_R = 0
        RGBLights.RGB_L = 1
        RGBLights.UNUSED = 2
        RGBLights.ALL = 3
    }
    
}

RGBLights.__initRGBLights()

class SonarUnit {
    static Centimeters: number
    private ___Centimeters_is_set: boolean
    private ___Centimeters: number
    get Centimeters(): number {
        return this.___Centimeters_is_set ? this.___Centimeters : SonarUnit.Centimeters
    }
    set Centimeters(value: number) {
        this.___Centimeters_is_set = true
        this.___Centimeters = value
    }
    
    static Inches: number
    private ___Inches_is_set: boolean
    private ___Inches: number
    get Inches(): number {
        return this.___Inches_is_set ? this.___Inches : SonarUnit.Inches
    }
    set Inches(value: number) {
        this.___Inches_is_set = true
        this.___Inches = value
    }
    
    public static __initSonarUnit() {
        SonarUnit.Centimeters = 0
        SonarUnit.Inches = 1
    }
    
}

SonarUnit.__initSonarUnit()

function tpbot_motors(left: number, right: number) {
    
    //  Standard TPBot V1 four-byte motor protocol; locally buffered safe subset.
    //  Keep rounding/clamping and all existing caller safety interlocks.
    let boundedLeft = Math.round(Math.max(-100, Math.min(100, left)))
    let boundedRight = Math.round(Math.max(-100, Math.min(100, right)))
    tpBot.motors(boundedLeft, boundedRight)
    //  Returned driver calls, not I2C acknowledgments or measured wheel motion.
    wheelDriverCalls += 1
    wheelDriverAt = input.runningTime()
    wheelDriverLeft = boundedLeft
    wheelDriverRight = boundedRight
}

function tpbot_singleheadlights(which: number, red: number, green: number, blue: number) {
    //  Standard TPBot headlights are one RGB group, not independent sides.
    let command2 = control.createBuffer(4)
    command2[0] = 0x20
    command2[1] = Math.round(Math.max(0, Math.min(255, red)))
    command2[2] = Math.round(Math.max(0, Math.min(255, green)))
    command2[3] = Math.round(Math.max(0, Math.min(255, blue)))
    pins.i2cWriteBuffer(0x10, command2)
}

function tpbot_ultrasonic(unit: number, maximumCm: number = 250): number {
    //  Official standard TPBot wiring: P16 trigger, P15 echo. P15 is INPUT only.
    pins.setPull(DigitalPin.P16, PinPullMode.PullNone)
    pins.digitalWritePin(DigitalPin.P16, 0)
    control.waitMicros(2)
    pins.digitalWritePin(DigitalPin.P16, 1)
    control.waitMicros(10)
    pins.digitalWritePin(DigitalPin.P16, 0)
    let duration = pins.pulseIn(DigitalPin.P15, PulseValue.High, Math.round(maximumCm * 58))
    if (duration <= 0) {
        return 0
    }
    
    return Math.idiv(duration, unit == SonarUnit.Inches ? 148 : 58)
}

//  PIP - REVIEWED CONTROL + EXPRESSIONS (micro:bit V2, STANDARD TPBOT)
//  Browser BLE UART transport; physical stop/interlocks retained.
let wheelDriverCalls = 0
let wheelDriverAt = -1
let wheelDriverLeft = 0
let wheelDriverRight = 0
tpbot_motors(0, 0)
//  Core/datalogger plus hardware RGB support; all local safety controls retained.
//  No reliable motor-speed, heading, lift, rear-obstacle or cliff measurement.
//  CALIBRATE THESE with the wheels on your chosen floor:
//  Inherited estimates only; NOT calibrated to TPBot distance or turn angle.
let FORWARD_MS = 650
//  Inherited time estimate only: check and calibrate TPBot turns before AUTO.
let RIGHT_TURN_MS = 230
let CALIBRATION_SPEED = 30
//  Short-lived navigation memory, not localisation or wheel-jam detection.
//  Automatic choices never restart a user stop or a latched safety fault.
//  Sonar profile is a weak, powered-session hint, never object identity.
let hazardEscapePending = false
let closeSearchPending = false
let closeSearchBusy = false
let closeSearchSince = -1
let closeClearSince = -1
let MAX_C_SEARCH_TURNS = 8
let hazardEscapeSince = -1
let ROUTE_RETRY_MS = 750
let MAX_ESCAPE_ATTEMPTS = 20
let escapeAttemptCount = 0
let escapeAttemptActive = false
//  Microphone disabled in v1.6: no sound-level calls or audio logging.
let pendingEscapeRows : string[] = []
let droppedEscapeRows = 0
let nextEscapeEventId = 1
let clearEscapeEvidenceRange = 0
let hazardEscapeUsed = false
let targetProfile : number[] = []
let targetProfileBank : number[] = []
let MAX_TARGET_VIEWS = 8
//  Each outcome is front range, side (1=left), result (1=clear), time, heading.
//  Heading is compass start heading when known, else -1 (wildcard).
//  This is range+heading-context memory, not a location or a map.
let exitChoiceMemory : number[] = []
//  v2.22: heading context for the current scan, verified-pivot flag, and
//  heading of the last checked exit (for progress-attributed blame).
let scanContextHeading = -1
let lastPivotWeak = false
let lastCheckedExitHeading = -1
//  v2.22: sudden-drop confirmation candidate (2 consecutive pings required).
let suddenDropAt = -1
let suddenDropRange = 0
let MAX_EXIT_CHOICES = 24
let lastCheckedExitRange = 0
let lastCheckedExitLeft = false
let lastCheckedExitAt = -30000
let gentleAvoidRequested = false
let detourResumeFollow = false
let lastDetourAt = -30000
let recentDetours = 0
let detourCruiseUntil = 0
let BYPASS_CLEAR_CM = 10
let BYPASS_POWER = 25
let BYPASS_STEP_MS = 350
let MAX_BYPASS_STEPS = 6
//  Requested power only: no encoders or trustworthy speed measurement.
//  Normal AUTO uses its fixed logical ceiling; range caps still apply; TPBot begins with neutral wheel trim.
//  Legacy adaptive paths are retained solely for regression comparisons; no UI/BLE toggle.
//  Normal AUTO retains cautiousAutoPower range caps above the 10cm stop boundary.
//  Legacy policy switch retained only for explicit historical regression tests.
//  Production-only autonomous motion improvements. No phone/BLE toggle.
//  Production S.A.D.: checked-route continuation has no timed motor-off bursts.
let lastUsbIdentityAt = -10000
//  Fixed logical normal-AUTO ceiling; not guaranteed full power or measured speed.
//  Physical/safety stops and bounded manoeuvres remain exceptions. No UI toggle.
let fullPowerAutoForward = true
//  Prevent repeated move/search loops without discarding real sonar hazards.
let boundedSadRechecks = true
let sadRecheckEpisodes = 0
let sadStuckCooldownUntil = 0
let sadCruiseEvidenceSince = -1
let sadCruiseEvidenceRange = 0
let sadCruiseEvidenceSequence = -1
let SAD_RECHECK_LIMIT = 2
let SAD_STUCK_RECHECK_COOLDOWN_MS = 10000
let continuousSadRoutes = true
let autonomousDriveSmoothing = true
let fiveCmForwardPolicy = true
let userSpeedControl = true
let nextUserCruiseIncreaseAt = 0
let adaptiveForwardPower = 25
let adaptiveMovingMs = 0
let adaptiveSamples = 0
let adaptiveAnchorRange = -1
let adaptiveEvidenceSince = -1
let adaptiveLastTick = -1
let adaptiveLastDriveAt = -1
let adaptiveLastRange = -1
let adaptiveLastIncreaseAt = -1000
let adaptiveUncertainUntil = 0
let adaptiveFailureUntil = 0
let rapidReblockUntil = 0
let rapidReblockCount = 0
let bypassMoveIssued = false
let bypassActive = false
let bypassSteps = 0
let bypassStartedAt = -1
let bypassContextRange = 0
let bypassReplanContext = 0
let queuedExitReason = ""
let autonomousEnabled = true
//  S.A.D. is continuous live-sonar exploring, not a measured-distance route.
let sadContinuous = true
let sadCruisePrime = false
let autoWatching = false
let nextAutoWatchAt = 12000
let autoWatchDeadline = 0
let autoLastTargetAt = 0
let autoCloseSince = -1
let stallScanOnlyRequested = false
let stallWatchStartedAt = -1
//  Bounded shared-sonar trend. Snapshots survive stop/reset for logging.
let progressRanges : number[] = []
let progressTimes : number[] = []
let progressLastPower = -101
let progressEvidenceAt = -1
let progressEvidenceCount = 0
let progressEvidenceSpan = 0
let progressEvidenceDelta10 = 0
let progressEvidenceRate10 = 0
let compassCheckAt = -1
let compassReject = "DISABLED"
let compassRawField10 = -1
let compassRawHeading10 = -1
let compassRawSample = 0
let stallWatchRange = 0
let stallWatchSamples = 0
let stallWatchSequence = -1
let stallWatchUpdatedAt = -1
let recentExitFailures = 0
let lastExitTroubleAt = -30000
let clearCruiseSince = -1
let nextFollowAccelerationAt = 0
let motorPowerDisplayUntil = 0
//  B chooses a forward-power ceiling, not a measured wheel speed.
//  0 off, 1 dim, 2 normal; genuine hazards override
let savedSpeedLevel = 3
let settingsDirty = false
let settingsChangedAt = -1
let settingsRestored = false
let speedLevel = 3
let speedPowers = [20, 35, 50, 75, 100]
let driveSpeed = 50
let showMph = false
//  Legacy neural weights removed in v2.23. No neural driving proposals.
//  A logical Sensors log, sharing append-only datalogger flash with scan rows.
let pendingSensorRows : string[] = []
let nextSensorRecordId = 1
let droppedSensorRows = 0
let sensorExportActive = false
let sensorExportRow = 1
let sensorExportEnd = 1
//  Separate experimental observer: NO new weights, predictions or action labels.
//  These records are observations only, not examples with verified safe actions.
//  Compass is navigation feedback, NOT a newly trained AI model.
let failedDirectionMemoryEnabled = true
let FAILED_DIRECTION_TTL_MS = 30000
//  At most eight (range, side, heading-or--1, time) observations, RAM only.
let failedDirections : number[] = []
let compassChoiceAttempted = false
let compassChoiceRange = 0
let compassChoiceLeft = false
let pendingStopRows : string[] = []
let recentStopRows : string[] = []
let droppedStopRows = 0
let nextStopId = 1
let compassEscapeEnabled = false
let compassPreparing = false
let compassReady = false
let compassTurnBusy = false
let compassStartHeading = -1
let compassTargetHeading = -1
let compassLastHeading = -1
let compassLastField = 0
let COMPASS_TURN_POWER = 100
let COMPASS_PULSE_MS = 140
let COMPASS_MAX_PULSES = 16
let COMPASS_DEADLINE_MS = 10000
let COMPASS_TOLERANCE_DEG = 15
let watchExportActive = false
let watchExportRow = 1
let watchExportEnd = 1
//  Look-ahead is a separate sonar trend heuristic, not a future-trained NN.
//  Public brain identity; separate from the neural weight-set identifier.
let AI_NAME = "PipMind"
let AI_VERSION = "2.72.6"
//  Build identification; no Bluetooth Event transport in this build.
let AUDIO_BUILD = "266-pip-drive-checkpoint-watch-only"
let pendingDecisionRows : string[] = []
let nextDecisionId = 1
let droppedDecisionRows = 0
let lastDecisionPollAt = -1000
let lastDecisionKey = ""
let decisionBootQueued = false
let personalitySelectedByLogo = false
let personalityFeedbackUntil = 0
let autonomyRunSince = -1
let autonomyFaceNextAt = 0
let eventDeferredCommands : number[] = []
let drivingToneHz = 0
let lastBLEAdvertiseRequestAt = -2000
let eventControlActive = false
let earlyRiskCooldownUntil = 0
let earlyRiskWindows = 0
let earlyRiskSince = -1
let earlyRiskUpdatedAt = -1
let earlyRiskRange = 0
let earlyClosingRate = 0
let earlyTimeToPathMs = 0
let earlyCautionUntil = 0
let earlyCautionPower = 30
let earlyScanRequested = false
//  Rule-based sonar trend risk observer; not a trained model.
let collisionAnchorAt = -1
let collisionAnchorRange = 0
let collisionSampleAt = -1
let collisionWindows = 0
let collisionEvidenceAt = -1
let collisionEvidenceRange = 0
let collisionTimeToAvoidMs = 0
let collisionScanRequested = false
let collisionCautionUntil = 0
let collisionCautionPower = 20
let collisionCooldownUntil = 0
let nnEscapeIndication = false
let nnCautionUntil = 0
let nnCautionPower = 30
let nnHighWindows = 0
let nnScanRequested = false
let nnEvidenceRange = 0
let nnEvidenceStartedAt = -1
let nnEvidenceUpdatedAt = -1
let nnScore = 0
let nnRecentWindows : string[] = []
let nnWindowAt = -1
let nnSamples = 0
let nnForwardSamples = 0
let nnPowerSum = 0
let nnValidSamples = 0
let nnFirstRange = 0
let nnLastRange = 0
let nnRangeSum = 0
let nnVariationSum = 0
let nnTiltSum = 0
let nnPreviousX = 0
let nnPreviousY = 0
let nnPreviousZ = 0
let nnPreviousAccelValid = false
let automaticHeadlightsOn = true
let headlightPreference = 0
let lightSampleCount = 0
let lightPendingState = -1
let lightPendingSince = 0
let lastLightSwitchAt = -3000
let ambientLightLevel = 0
//  Raw LED-matrix units, not lux; installation-specific thresholds.
let HEADLIGHT_DARK_LEVEL = 20
let HEADLIGHT_BRIGHT_LEVEL = 25
let lightRecent : number[] = []
let lastLightDiagnosticAt = -2000
let hazards = false
let recovering = false
let obstacleRecoveryRequested = false
let recoveryAttempts = 0
let totalRecoveries = 0
let REVERSE_SPEED = 100
//  v2.37 autonomous recovery reverse
let REMOTE_REVERSE_POWER = 35
//  preserve manual reverse cap
let REVERSE_MS = 900
//  v2.35: user-selected longer autonomous recovery burst
let dockRequested = false
//  0 ordinary, 1 search, 2 possible home match, 4 scan. No charging mode.
let dockMode = 0
let MAX_SAVED_SCANS = 144
//  Six values per slot: scan ID, time, and four relative-direction distances.
let scanMemory : number[] = []
let savedScanCount = 0
let nextScanSlot = 0
let nextScanId = 1
let flashReady = false
let flashBusy = false
let pendingFlashRows : string[] = []
let lastCruiseSavedAt = -2000
let roamStepStartedAt = -1
let roamStepSpeed = 50
let flashFull = false
let serialHeaderSent = false
let bleConnected = false
let bleOutbox : string[] = []
let bleDump : string[] = []
let homeKnown = false
let homeDistances : number[] = []
let learnRequested = false
let logoDownAt = -1
let quietMode = false
let callArmed = false
let comeRequested = false
let COME_STOP_CM = 10
let COME_MAX_CM = 80
let COME_SPEED = 30
let bPending = false
let firstBPressAt = 0
let DOUBLE_PRESS_MS = 350
let TURN_SPEED = 35
//  Earlier approach checks and lower-power, stopped sonar fan turns.
//  User-selected normal approach stop. Safety/risk checks can stop earlier.
let ROAM_AVOID_CM = 10
let BYPASS_CONTINUE_CM = 10
let COLLISION_CHECK_CM = 10
let ADAPTIVE_BOOST_MIN_CM = 60
let ROAM_SLOW_CM = 10
let AVOID_TURN_SPEED = 25
let MIN_SPEED = 20
let MAX_SPEED = 100
let PIVOT_STOP_CM = 10
let CELL_CM = 20
let STOP_CM = 10
let NAV_CLEAR_CM = 10
let SUDDEN_DROP_CM = 12
let SUDDEN_ZONE_CM = 60
let CONTROL_TICK_MS = 10
let SONAR_INTERVAL_MS = 60
let SONAR_MAX_CM = 250
let MAX_MOVES = 40
//  Map: 0 unknown, 1 visited, 2 detected obstacle.
let sonarDistance = 0
let sonarUpdatedAt = -1000
let sonarSequence = 0
let cells : number[] = []
let x = 2
let y = 2
let heading = 0
let browserAutoMode = false
let browserSignal = 0
let indicatingRight = false
let indicatingLeft = false
//  Fixed open-loop balance for the reported left pull (viewed from behind).
//  Reduces the faster-assumed right side by two more command points than v2.11.
//  Not measured wheel speed, automatic calibration, or heading feedback.
let RIGHT_FORWARD_TRIM = 0
//  Original event-driven, Vector-inspired styling; no Vector SDK/assets.
//  Personality is display-only. PLAY body demo is explicit, one-shot, default OFF.
let personalityMode = "CURIOUS"
let playModeActive = false
let playBodyEnabled = false
let playBodyRequest = false
let playMotionAuthorised = false
let playTriggerCount = 0
let playNoReaction = false
let PLAY_CLEAR_CM = 60
let PLAY_PULSE_POWER = 25
let pipFaceKind = 0
let pipFaceUntil = 0
let controlEpoch = 0
let startupScanning = false
let startupPending = false
let startupWarning = false
let startupEndsAt = 0
let followModeSelected = false
let followEnabled = false
let followTargetLocked = false
let followSearchRequested = false
let followSearchBusy = false
let followSearchReference = 0
let FOLLOW_SEARCH_TURN_MS = 70
let followCruising = false
let followLastRange = 0
let lastFollowSavedAt = -5000
let FOLLOW_STOP_CM = 10
let FOLLOW_START_CM = 18
let FOLLOW_EMERGENCY_CM = 10
let FOLLOW_MAX_CM = 180
let FOLLOW_MOTION_CM = 4
//  AI may release only its own parking hold, never a manual stop or E/L fault.
let aiParking = false
let aiParkingSince = -1
let aiParkClearSince = -1
let aiParkLastSequence = -1
let aiParkLastSampleAt = -1
let aiParkClearSamples = 0
let manualStartRequested = false
let remoteManual = false
let remoteDirection = ""
let remoteLastCommandAt = -1
let remoteDirectionSince = -1
let remoteNeedsRelease = false
let remoteRampAt = -1000
let remoteBrakeUntil = -1
let remoteThrottleSince = -1
let remotePivotSince = -1
let remoteApplying = false
let REMOTE_TIMEOUT_MS = 450
let REMOTE_REVERSE_MS = 500
let REMOTE_TURN_MS = 700
let running = false
let lastMotorLeft = -101
let lastMotorRight = -101
let stopReason = "READY"
let startRequested = false
let moves = 0
let blockedTurns = 0
let dx = [0, 1, 0, -1]
let dy = [-1, 0, 1, 0]
//  Fresh callers reassert ordinary AUTO forward at 60 ms; other nonzero requests at 150 ms.
//  Experimental suspected-impact observer, not a physical collision sensor.
//  Actual commanded front-indicator lamp state, published by headlights().
let indicatorLampOn = false
let indicatorClickWasLit = false
let indicatorClickUntil = 0
//  v2.38: reverse target + weak session-only approach-context memory.
let REVERSE_CLEAR_CM = 30
//  heading, close sonar cm, learned time, last matched time; max 8 records.
//  NOT a position map, object identity or learned model output.
let approachMemory : number[] = []
let nextApproachProbeAt = 0
let impactWhiteUntil = 0
let impactBeepPending = false
let impactLastAt = -5000
let impactEligibleSince = -1
let impactPrevValid = false
let impactPrevX = 0
let impactPrevY = 0
let impactPrevZ = 0
let impactPreviousSampleAt = -1
let lastMotorSentAt = -1000
let motorRequestSequence = 0
let motorSentEpoch = -1
let motorState = "BOOT_STOPPED"
let motorHandoverCount = 0
wheelDriverCalls = 0
wheelDriverAt = -1
wheelDriverLeft = 0
wheelDriverRight = 0
//  Command-power ceiling, not measured speed or braking distance.
//  No steering inference from a forward-only sonar reading.
function cautiousAutoPower(distance: number): number {
    if (distance <= STOP_CM) {
        return 0
    }
    
    if (distance >= 60) {
        return 100
    }
    
    if (distance <= 20) {
        return 35
    }
    
    return 35 + Math.idiv((distance - 20) * 65, 40)
}

//  Permission, dispatch and output caching are separate; none proves wheel motion.
function motorPermission(epoch: number): boolean {
    //  RC-only build: no autonomous or physical-start path may power motors.
    if (!browserSession || !remoteManual || !browserManualDriveAllowed()) {
        return false
    }
    
    return (!browserAutoMode || bleConnected && input.runningTime() - browserLastPacketAt < BROWSER_LEASE_MS) && epoch == controlEpoch && (running || remoteManual) && !startupPending && !startupWarning && !compassPreparing && !aiParking && !(playModeActive && !playMotionAuthorised && !startupScanning) && !(remoteManual && !remoteApplying)
}

function motorHandover() {
    
    //  Cache invalidation only. Never starts motors or clears a safety lock.
    motorRequestSequence += 1
    motorSentEpoch = -1
    motorHandoverCount += 1
    motorState = "HANDOVER_WAIT_REQUEST"
}

function motorCommit(left: number, right: number, epoch: number, sequence: number) {
    
    let now = input.runningTime()
    let ordinaryAuto = autonomousEnabled && !followEnabled && !followModeSelected && !remoteManual && !playModeActive && !recovering && !startupScanning && !compassTurnBusy && dockMode != 4 && left > 0 && left == right
    let interval = ordinaryAuto ? 60 : 150
    //  An obsolete request that has not entered the driver owns no output.
    //  Dropping it must not zero a newer request or a restarted run.
    //  Explicit zero requests and post-driver corrective stops remain unconditional.
    if ((left != 0 || right != 0) && (sequence != motorRequestSequence || epoch != controlEpoch)) {
        return
    }
    
    //  Every explicit zero request reaches the driver; never waits on flash.
    if (left != 0 || right != 0) {
        if (!motorPermission(epoch)) {
            left = 0
            right = 0
        } else if (left == lastMotorLeft && right == lastMotorRight && motorSentEpoch == epoch && now - lastMotorSentAt < interval) {
            return
        }
        
    }
    
    let correctedLeft = left
    let correctedRight = right
    //  Equal logical wheel requests start equal. Floor/turn calibration unverified.
    //  Publish before the driver: its I2C calls may yield. A newer STOP must
    //  not be overwritten by this older caller's cache update on return.
    lastMotorLeft = left
    lastMotorRight = right
    lastMotorSentAt = now
    motorSentEpoch = epoch
    motorState = left == 0 && right == 0 ? "STOPPED" : (left > 0 && right > 0 ? "FORWARD_COMMAND" : (left < 0 && right < 0 ? "REVERSE_COMMAND" : "TURN_COMMAND"))
    tpbot_motors(correctedLeft, correctedRight)
    //  Bounded corrective stop if authority changed during the driver call.
    //  This does not make the two wheel I2C transactions atomic.
    if ((left != 0 || right != 0) && (sequence != motorRequestSequence || epoch != controlEpoch || !motorPermission(epoch))) {
        lastMotorLeft = 0
        lastMotorRight = 0
        lastMotorSentAt = input.runningTime()
        motorSentEpoch = -1
        motorState = "CANCELLED_COMPLETION"
        tpbot_motors(0, 0)
    }
    
}

//  Unknown range is NOT clear space. An explicitly held browser-manual
//  direction may continue at its selected power only with a live sampler/lease.
//  Browser-manual distance avoidance is disabled; live control still required.
let remoteUnknownSince = -1
let remotePressurePercent = 100
let remoteSteering = 0
function browserManualDriveAllowed() {
    let nowUnknown = input.runningTime()
    return browserSession && bleConnected && remoteManual && !remoteNeedsRelease && browserEpoch == controlEpoch && nowUnknown - browserLastPacketAt < BROWSER_LEASE_MS && nowUnknown - remoteLastCommandAt < REMOTE_TIMEOUT_MS && nowUnknown - sonarUpdatedAt <= 200 && (remoteDirection.length == 1 && "FBLR".indexOf(remoteDirection) >= 0)
}

function setWheels(left2: number, right2: number) {
    let distance: number;
    let cap: number;
    
    motorRequestSequence += 1
    let sequence = motorRequestSequence
    let epoch = controlEpoch
    //  Invalid numeric input is not permission for a motor request.
    if (left2 != left2 || right2 != right2) {
        motorCommit(0, 0, epoch, sequence)
        reportStop("INVALID_MOTOR_COMMAND")
        return
    }
    
    left2 = Math.round(Math.max(-100, Math.min(100, left2)))
    right2 = Math.round(Math.max(-100, Math.min(100, right2)))
    if (!motorPermission(epoch)) {
        left2 = 0
        right2 = 0
    }
    
    if (left2 != 0 || right2 != 0) {
        sensorExportActive = false
        if (flashBusy) {
            motorState = "WAIT_FLASH"
            while (flashBusy && motorPermission(epoch) && sequence == motorRequestSequence) {
                basic.pause(5)
            }
        }
        
        //  No hardware has been written by this request yet. If superseded,
        //  leave the newer owner's output alone instead of sending a stale STOP.
        if (epoch != controlEpoch || sequence != motorRequestSequence) {
            return
        }
        
        if (!motorPermission(epoch)) {
            motorCommit(0, 0, epoch, sequence)
            return
        }
        
        distance = currentDistance()
        if (distance <= 0 && !browserManualDriveAllowed()) {
            if (remoteManual) {
                remoteHalt("REMOTE_NO_ECHO")
            } else {
                reportStop("NO_FORWARD_ECHO")
            }
            
            return
        }
        
        if (!browserManualDriveAllowed() && !(left2 < 0 && right2 < 0) && distance > 0 && distance <= STOP_CM) {
            if (remoteManual) {
                remoteHalt("REMOTE_OBJECT_AHEAD")
            } else {
                reportStop("OBJECT_AHEAD")
            }
            
            return
        }
        
        if (!browserManualDriveAllowed() && left2 > 0 && right2 > 0 && followEnabled && distance <= FOLLOW_EMERGENCY_CM) {
            reportStop("OBJECT_AHEAD")
            return
        }
        
        if (autonomousEnabled && !followEnabled && !followModeSelected && !remoteManual && !playModeActive && !recovering && !startupScanning && !compassTurnBusy && dockMode != 4 && left2 > 0 && left2 == right2) {
            cap = cautiousAutoPower(distance)
            left2 = Math.min(left2, cap)
            right2 = Math.min(right2, cap)
        }
        
    }
    
    if (left2 <= 0 || left2 != right2) {
        resetStallWatch()
    }
    
    motorCommit(left2, right2, epoch, sequence)
    if (!reverseCommanded() && !indicatedTurnCommanded()) {
        setDrivingTone(0)
    }
    
}

function blockedRouteFault(reason: string) {
    return reason == "REVERSE_TARGET_NOT_REACHED" || reason == "CLOSE_OBJECT_RETRY" || reason == "NO_CLEAR_EXIT" || reason == "NO_CLEAR_DETOUR" || reason == "POSSIBLY_STUCK_NO_EXIT" || reason == "REPEATED_PATH_FAILURE" || reason == "REPEATED_DETOUR_FAILURE" || reason == "ESCAPE_FAILED" || reason == "MORE_TURN_CLEARANCE_NEEDED"
}

function closeLetterFault(reason2: string) {
    return reason2 == "OBJECT_AHEAD" || reason2 == "PROFILE_TOO_CLOSE" || reason2 == "TOO_CLOSE_TO_TURN" || reason2 == "TURN_CLEARANCE"
}

function reportStop(reason3: string) {
    
    let diagnosticLeft = lastMotorLeft
    let diagnosticRight = lastMotorRight
    let diagnosticFront = currentDistance()
    compassTurnBusy = false
    //  v2.30: valid close sonar can authorise one blind, bounded reverse.
    //  Never from manual/Follow, user stop, missing echo, or exhausted budget.
    let closeReverse = !playModeActive && !startupScanning && reason3 == "OBJECT_AHEAD" && running && autonomousEnabled && !followModeSelected && !followEnabled && !remoteManual && !recovering && !closeSearchBusy && currentDistance() > 0 && currentDistance() <= STOP_CM && escapeAttemptCount < MAX_ESCAPE_ATTEMPTS
    aiParking = false
    let wasCloseSearching = closeSearchBusy
    if (wasCloseSearching && (reason3 == "MORE_TURN_CLEARANCE_NEEDED" || reason3 == "TURN_CLEARANCE")) {
        reason3 = "C_SEARCH_INTERRUPTED"
    }
    
    let armCloseSearch = !playModeActive && !startupScanning && !closeReverse && running && !wasCloseSearching && closeLetterFault(reason3) && !followModeSelected && escapeAttemptCount < MAX_ESCAPE_ATTEMPTS
    finishEscapeAttempt(blockedRouteFault(reason3) || reason3 == "RECOVERY_LIMIT" ? "FAILED" : "SAFETY_STOP")
    let blockedRoute = blockedRouteFault(reason3)
    let armEscape = !playModeActive && !startupScanning && (closeReverse || running && !wasCloseSearching && blockedRoute && !followModeSelected && escapeAttemptCount < MAX_ESCAPE_ATTEMPTS)
    obstacleRecoveryRequested = false
    //  Stop now; only eligible escape faults can arm the bounded retry timer.
    startRequested = false
    learnRequested = false
    dockRequested = false
    comeRequested = false
    startupPending = false
    startupWarning = false
    stopReason = reason3
    stopExploring()
    noteCompassDirectionFailure(reason3)
    if (blockedRoute || reason3 == "BYPASS_REBLOCKED" || reason3 == "PATH_BLOCKED") {
        adaptiveForwardPower = Math.max(20, Math.min(25, adaptiveForwardPower - 5))
        adaptiveFailureUntil = input.runningTime() + 3000
    }
    
    hazards = true
    hazardEscapePending = armEscape
    hazardEscapeSince = -1
    closeSearchPending = armCloseSearch
    if (armCloseSearch) {
        basic.showString("C", 0)
        closeSearchSince = input.runningTime()
    }
    
    if (armEscape) {
        //  Start the delay only AFTER the eligible route letter is shown.
        //  Route retries remain separate from checked C searching and E/L stops.
        basic.showString(faultLetter(), 0)
        hazardEscapeSince = input.runningTime()
        serial.writeLine("RECOVERY,ARMED,REASON," + reason3 + ",FRONT_CM," + ("" + currentDistance()) + ",TRIES," + ("" + escapeAttemptCount))
    }
    
    queueBLE("STOP_REASON," + reason3)
    serial.writeLine("STOP_REASON," + reason3)
    recordStopDiagnostic(reason3, diagnosticFront, diagnosticLeft, diagnosticRight)
}

//  Keep caller/preference compatibility, but never drive an unprovided LED output.
function showHazardWarning() {
    return hazards || hazardEscapePending || recovering
}

//  LED-matrix light sensing: 0=dark, 255=bright. The first reading may be 0.
//  Separate thresholds and dwell times avoid reacting to a single shadow.
function updateAutomaticHeadlights() {
    let required: any;
    
    let level = input.lightLevel()
    lightSampleCount += 1
    //  The runtime's first reading can initialise sensing and return zero.
    if (lightSampleCount == 1) {
        return
    }
    
    lightRecent.push(level)
    if (lightRecent.length > 3) {
        lightRecent.shift()
    }
    
    if (lightRecent.length < 3) {
        return
    }
    
    //  Three-sample median rejects one isolated flash/shadow without blanking
    //  the display or disabling LEDs (which would also disable light sensing).
    let filteredLight = lightRecent[0] + lightRecent[1] + lightRecent[2] - Math.min(lightRecent[0], Math.min(lightRecent[1], lightRecent[2])) - Math.max(lightRecent[0], Math.max(lightRecent[1], lightRecent[2]))
    ambientLightLevel = filteredLight
    let proposed = filteredLight <= HEADLIGHT_DARK_LEVEL ? 1 : (filteredLight >= HEADLIGHT_BRIGHT_LEVEL ? 0 : -1)
    let now = input.runningTime()
    if (proposed < 0 || proposed == 1 == automaticHeadlightsOn) {
        lightPendingState = -1
    } else if (proposed != lightPendingState) {
        lightPendingState = proposed
        lightPendingSince = now
    } else {
        required = proposed == 1 ? 750 : 1500
        if (now - lightPendingSince >= required && now - lastLightSwitchAt >= 2000) {
            automaticHeadlightsOn = proposed == 1
            lastLightSwitchAt = now
            lightPendingState = -1
            headlights()
        }
        
    }
    
    //  USB diagnostics only while parked; no new Bluetooth or display overlay.
    if (!running && !startupPending && !startupWarning && now - lastLightDiagnosticAt >= 2000) {
        lastLightDiagnosticAt = now
        serial.writeLine("LIGHT,RAW," + ("" + level) + ",FILTERED," + ("" + filteredLight) + ",AUTO_ON," + ("" + (automaticHeadlightsOn ? 1 : 0)) + ",DARK_AT," + ("" + HEADLIGHT_DARK_LEVEL) + ",BRIGHT_AT," + ("" + HEADLIGHT_BRIGHT_LEVEL) + ",WARNING_OVERRIDE," + ("" + (showHazardWarning() ? 1 : 0)))
    }
    
}

function headlights() {
    
    if (showHazardWarning() || reverseCommanded() || hazardEscapePending) {
        indicatorLampOn = false
        //  hazard flashes are not directional indicators
        if (Math.idiv(input.runningTime(), 300) % 2 == 0) {
            tpbot_singleheadlights(RGBLights.ALL, 255, 100, 0)
        } else {
            tpbot_singleheadlights(RGBLights.ALL, 0, 0, 0)
        }
        
        return
    }
    
    let white = headlightPreference == 1 || headlightPreference == 0 && automaticHeadlightsOn ? 255 : 0
    let directionalFlashOn = Math.idiv(input.runningTime(), 250) % 2 == 0
    let signal = browserSignal != 0 || (indicatingLeft || indicatingRight) && (running || remoteManual)
    if (signal) {
        tpbot_singleheadlights(RGBLights.ALL, directionalFlashOn ? 255 : 0, directionalFlashOn ? 100 : 0, 0)
    } else {
        tpbot_singleheadlights(RGBLights.ALL, white, white, white)
    }
    
    indicatorLampOn = signal && directionalFlashOn
}

function clearMap() {
    
    roamStepStartedAt = -1
    setWheels(0, 0)
    cells = []
    for (let i = 0; i < 25; i++) {
        cells.push(0)
    }
    x = 2
    y = 2
    heading = 0
    moves = 0
    blockedTurns = 0
    cells[y * 5 + x] = 1
}

function resetStallWatch() {
    
    stallWatchStartedAt = -1
    stallWatchRange = 0
    stallWatchSamples = 0
    stallWatchSequence = -1
    stallWatchUpdatedAt = -1
    progressRanges = []
    progressTimes = []
    progressLastPower = -101
}

function stopExploring() {
    
    playModeActive = false
    playBodyEnabled = false
    playBodyRequest = false
    playMotionAuthorised = false
    
    pipFaceUntil = 0
    
    controlEpoch += 1
    startupScanning = false
    
    sadCruisePrime = false
    adaptiveForwardPower = Math.min(adaptiveForwardPower, 25)
    clearAdaptiveEvidence()
    bypassMoveIssued = false
    bypassActive = false
    bypassSteps = 0
    bypassStartedAt = -1
    closeSearchPending = false
    closeSearchBusy = false
    closeSearchSince = -1
    closeClearSince = -1
    clearEarlyRisk()
    clearCollisionRisk()
    nnEscapeIndication = false
    nnCautionUntil = 0
    nnHighWindows = 0
    nnScanRequested = false
    nnEvidenceStartedAt = -1
    nnEvidenceUpdatedAt = -1
    hazardEscapePending = false
    gentleAvoidRequested = false
    queuedExitReason = ""
    stallScanOnlyRequested = false
    resetStallWatch()
    suddenDropAt = -1
    followSearchRequested = false
    followSearchBusy = false
    followSearchReference = 0
    indicatingLeft = false
    roamStepStartedAt = -1
    clearCruiseSince = -1
    nextFollowAccelerationAt = 0
    followTargetLocked = false
    followCruising = false
    followLastRange = 0
    recovering = false
    followEnabled = false
    startupWarning = false
    dockMode = 0
    indicatingRight = false
    running = false
    setWheels(0, 0)
    headlights()
}

//  Interruptible wait, so the stop button is checked during turns.
function waitWhileRunning(milliseconds: number): boolean {
    let waitEpoch = controlEpoch
    let deadline = input.runningTime() + milliseconds
    while (running && waitEpoch == controlEpoch && input.runningTime() < deadline) {
        if ((lastMotorLeft != 0 || lastMotorRight != 0) && currentDistance() <= 0) {
            reportStop("NO_FORWARD_ECHO")
            return false
        }
        
        basic.pause(10)
    }
    return running && waitEpoch == controlEpoch
}

//  All consumers share ONE sonar sampler, avoiding overlapping pings.
function currentDistance(): number {
    if (input.runningTime() - sonarUpdatedAt > 200) {
        return 0
    }
    
    return sonarDistance
}

function nextDistance(): number {
    
    //  A stop followed by a fresh start must not revive an older sonar wait.
    let sampleEpoch = controlEpoch
    let previous = sonarSequence
    let deadline2 = input.runningTime() + 250
    while (running && sampleEpoch == controlEpoch && sonarSequence == previous && input.runningTime() < deadline2) {
        basic.pause(CONTROL_TICK_MS)
    }
    if (!running || sampleEpoch != controlEpoch || sonarSequence == previous) {
        return 0
    }
    
    return currentDistance()
}

//  Measure while stationary. Use the nearest of two valid readings, up to five tries.
//  This reduces some noisy readings, but cannot fix sonar blind spots.
function stopAndCheck(): number {
    let measured: number;
    
    let checkEpoch = controlEpoch
    setWheels(0, 0)
    if (checkEpoch != controlEpoch || !waitWhileRunning(50)) {
        return 0
    }
    
    let nearest = 10000
    let validReadings = 0
    let attempt = 0
    while (attempt < 5 && validReadings < 2) {
        if (!running || checkEpoch != controlEpoch) {
            return 0
        }
        
        measured = nextDistance()
        if (!running || checkEpoch != controlEpoch) {
            return 0
        }
        
        if (measured > 0) {
            nearest = Math.min(nearest, measured)
            validReadings += 1
        }
        
        attempt += 1
    }
    //  Two echoes required. A close reading is never discarded as an outlier.
    if (validReadings < 2) {
        return 0
    }
    
    return nearest
}

//  v2.22: stopped compass heading for scan context. Returns -1 when
//  unavailable/unreliable; callers must fail open to v2.21 timed behaviour.
function scanEntryHeading(): number {
    //  Compass removed: no sensor access, calibration or heading authority.
    return -1
}

//  v2.22: verify a timed pivot actually rotated the chassis.
//  Returns signed delta in the intended direction (deg), or -1000 when
//  compass is unavailable/unreliable (caller accepts timed turn as before).
//  Never reads under motor drive; caller must have stopped motors first.
function compassVerifyPivot(left3: boolean, beforeHeading: number): number {
    //  Compass removed: no sensor access, calibration or heading authority.
    return -1000
}

function turnRight() {
    let delta2: number;
    
    let turnEpoch = controlEpoch
    setWheels(0, 0)
    if (!running || turnEpoch != controlEpoch) {
        return
    }
    
    //  Signal while stopped first, then keep signalling through the turn.
    indicatingLeft = false
    indicatingRight = true
    headlights()
    if (!waitWhileRunning(dockMode == 4 ? 80 : 250)) {
        if (turnEpoch != controlEpoch) {
            return
        }
        
        indicatingRight = false
        headlights()
        return
    }
    
    //  v2.22: capture stopped heading before the timed pivot.
    let beforeHeading2 = compassReady ? compassReadStopped() : -1
    microsoftSteerWheels(200, TURN_SPEED)
    let finished = waitWhileRunning(RIGHT_TURN_MS)
    if (turnEpoch != controlEpoch) {
        return
    }
    
    setWheels(0, 0)
    if (turnEpoch != controlEpoch) {
        return
    }
    
    indicatingRight = false
    headlights()
    lastPivotWeak = false
    if (finished && running) {
        delta2 = compassVerifyPivot(false, beforeHeading2)
        if (!running) {
            return
        }
        
        if (delta2 != -1000 && delta2 < 30) {
            serial.writeLine("COMPASS,VERIFY_RETRY,RIGHT," + ("" + Math.round(delta2)))
            if (currentDistance() > PIVOT_STOP_CM) {
                microsoftSteerWheels(200, COMPASS_TURN_POWER)
                waitForAvoidanceTurn(COMPASS_PULSE_MS)
                setWheels(0, 0)
                waitWhileRunning(80)
                delta2 = compassVerifyPivot(false, beforeHeading2)
                if (!running) {
                    return
                }
                
            }
            
            if (delta2 != -1000 && delta2 < 30) {
                serial.writeLine("COMPASS,VERIFY_WEAK,RIGHT," + ("" + Math.round(delta2)))
                lastPivotWeak = true
            }
            
        }
        
        if (!lastPivotWeak) {
            heading = (heading + 1) % 4
        }
        
    } else if (finished) {
        heading = (heading + 1) % 4
    }
    
    waitWhileRunning(80)
}

function turnLeft() {
    let delta3: number;
    
    let turnEpoch = controlEpoch
    setWheels(0, 0)
    if (!running || turnEpoch != controlEpoch) {
        return
    }
    
    //  Signal while stopped first, then keep signalling through the turn.
    indicatingRight = false
    indicatingLeft = true
    headlights()
    if (!waitWhileRunning(dockMode == 4 ? 80 : 250)) {
        if (turnEpoch != controlEpoch) {
            return
        }
        
        indicatingLeft = false
        headlights()
        return
    }
    
    let beforeHeading3 = compassReady ? compassReadStopped() : -1
    microsoftSteerWheels(-200, TURN_SPEED)
    let finished2 = waitWhileRunning(RIGHT_TURN_MS)
    if (turnEpoch != controlEpoch) {
        return
    }
    
    setWheels(0, 0)
    if (turnEpoch != controlEpoch) {
        return
    }
    
    indicatingLeft = false
    headlights()
    lastPivotWeak = false
    if (finished2 && running) {
        delta3 = compassVerifyPivot(true, beforeHeading3)
        if (!running) {
            return
        }
        
        if (delta3 != -1000 && delta3 < 30) {
            serial.writeLine("COMPASS,VERIFY_RETRY,LEFT," + ("" + Math.round(delta3)))
            if (currentDistance() > PIVOT_STOP_CM) {
                microsoftSteerWheels(-200, COMPASS_TURN_POWER)
                waitForAvoidanceTurn(COMPASS_PULSE_MS)
                setWheels(0, 0)
                waitWhileRunning(80)
                delta3 = compassVerifyPivot(true, beforeHeading3)
                if (!running) {
                    return
                }
                
            }
            
            if (delta3 != -1000 && delta3 < 30) {
                serial.writeLine("COMPASS,VERIFY_WEAK,LEFT," + ("" + Math.round(delta3)))
                lastPivotWeak = true
            }
            
        }
        
        if (!lastPivotWeak) {
            heading = (heading + 3) % 4
        }
        
    } else if (finished2) {
        heading = (heading + 3) % 4
    }
    
    waitWhileRunning(80)
}

function reverseAndRecheck(): boolean {
    
    setWheels(0, 0)
    if (!running || followEnabled) {
        return false
    }
    
    //  Do not use a missing front echo as evidence of a physical blockage.
    if (currentDistance() <= 0) {
        reportStop("NO_FORWARD_ECHO")
        return false
    }
    
    if (escapeAttemptCount >= MAX_ESCAPE_ATTEMPTS) {
        reportStop("RECOVERY_LIMIT")
        return false
    }
    
    recovering = true
    stopReason = "REVERSING_BRIEFLY"
    headlights()
    if (!waitWhileRunning(200)) {
        recovering = false
        return false
    }
    
    //  Any valid front distance can permit a bounded reverse; missing echo cancels.
    if (currentDistance() <= 0) {
        reportStop("NO_FORWARD_ECHO")
        return false
    }
    
    //  Blind behind: existing bounded power/time burst; no claim of rear clearance.
    beginEscapeAttempt()
    recoveryAttempts += 1
    totalRecoveries += 1
    hazardEscapeUsed = true
    setWheels(-REVERSE_SPEED, -REVERSE_SPEED)
    serial.writeLine("RECOVERY,REVERSE_COMMAND," + ("" + lastMotorLeft) + "," + ("" + lastMotorRight) + ",FRONT_CM," + ("" + currentDistance()) + ",TRIES," + ("" + escapeAttemptCount))
    let finished3 = waitForReverseClearance(REVERSE_MS)
    setWheels(0, 0)
    recovering = false
    headlights()
    if (!finished3 || !running) {
        return false
    }
    
    let ahead = stopAndCheck()
    if (!running) {
        return false
    }
    
    if (ahead <= 0) {
        reportStop("NO_FORWARD_ECHO")
        return false
    }
    
    if (ahead < REVERSE_CLEAR_CM) {
        reportStop(escapeAttemptCount >= MAX_ESCAPE_ATTEMPTS ? "RECOVERY_LIMIT" : "REVERSE_TARGET_NOT_REACHED")
        return false
    }
    
    //  Partial travel invalidates the old timed grid estimate. Start a new
    //  local origin, while preserving total-move and recovery limits.
    let previousMoves = moves
    clearMap()
    moves = previousMoves
    stopReason = "RUNNING"
    return true
}

//  Small reactive controller: STOP beats DRIVE on every sensor update.
//  Sonar calls are bounded, but they and MakeCode scheduling can exceed a tick.
function forwardOneCell(): boolean {
    let distance: number;
    
    let cellEpoch = controlEpoch
    if (!running) {
        return false
    }
    
    let stepSpeed = driveSpeed
    let deadline3 = input.runningTime() + Math.round(FORWARD_MS * CALIBRATION_SPEED / stepSpeed)
    while (running && cellEpoch == controlEpoch && input.runningTime() < deadline3) {
        distance = currentDistance()
        if (distance <= 0 || distance <= STOP_CM) {
            //  Stale, invalid, or too close: stop rather than assume clear.
            if (distance <= 0) {
                queueRoamingExitScan("NO_FORWARD_ECHO")
            } else {
                stopForKnownObstacle("OBJECT_AHEAD")
            }
            
            return false
        }
        
        if (!running) {
            break
        }
        
        setWheels(stepSpeed, stepSpeed)
        basic.pause(CONTROL_TICK_MS)
    }
    //  An older cell must not stop or report success for a newer run.
    if (cellEpoch != controlEpoch) {
        return false
    }
    
    setWheels(0, 0)
    return running && cellEpoch == controlEpoch
}

//  Logo controls are accepted only while fully stopped. Neither starts motors.
function logoControlsAllowed(): boolean {
    return !(running || startupPending || startupWarning || startupScanning || recovering || compassPreparing || compassTurnBusy || closeSearchPending || hazardEscapePending || obstacleRecoveryRequested || remoteManual || lastMotorLeft != 0 || lastMotorRight != 0)
}

input.onLogoEvent(TouchButtonEvent.Pressed, function on_logo_pressed() {
    
    logoDownAt = logoControlsAllowed() ? input.runningTime() : -1
})
input.onLogoEvent(TouchButtonEvent.Released, function on_logo_released() {
    
    let started = logoDownAt
    logoDownAt = -1
    if (started < 0 || !logoControlsAllowed()) {
        return
    }
    
    if (input.runningTime() - started >= 1200) {
        quietMode = !quietMode
        setDrivingTone(0)
        serial.writeLine("QUIET," + ("" + (quietMode ? 1 : 0)))
        queueBLE("QUIET," + ("" + (quietMode ? 1 : 0)))
        personalityFeedbackUntil = input.runningTime() + 1000
        //  Nonblocking face feedback. No scrolling or audio acknowledgment.
        requestPipFace(quietMode ? 0 : 3, 1000)
        return
    }
    
    if (personalityMode == "CALM") {
        personalityMode = "CURIOUS"
    } else if (personalityMode == "CURIOUS") {
        personalityMode = "PLAYFUL"
    } else {
        personalityMode = "CALM"
    }
    
    personalitySelectedByLogo = true
    personalityFeedbackUntil = input.runningTime() + 1000
    requestPipFace(personalityMode == "CALM" ? 0 : (personalityMode == "CURIOUS" ? 3 : 6), 1000)
})
function dockingFault() {
    
    stopExploring()
    dockMode = 0
    hazards = true
    headlights()
}

//  Small nearest-example comparison, not a learned route or a position fix.
function matchingOldScan(readings: number[]): number {
    let base: number;
    let total: number;
    let largest: number;
    let compared: number;
    let observed: number;
    let old: number;
    let difference: number;
    let bestId = 0
    let bestAverage = 9
    for (let slot = 0; slot < savedScanCount; slot++) {
        base = slot * 6
        for (let rotation = 0; rotation < 4; rotation++) {
            total = 0
            largest = 0
            compared = 0
            for (let direction = 0; direction < 4; direction++) {
                observed = readings[(direction + rotation) % 4]
                old = scanMemory[base + 2 + direction]
                if (observed > 0 && old > 0) {
                    difference = Math.abs(observed - old)
                    total += difference
                    largest = Math.max(largest, difference)
                    compared += 1
                }
                
            }
            if (compared >= 3 && total / compared < bestAverage && largest <= 15) {
                bestAverage = total / compared
                bestId = scanMemory[base]
            }
            
        }
    }
    return bestId
}

function rememberScan(readings2: number[]) {
    
    if (readings2.length != 4) {
        return
    }
    
    let similarId = matchingOldScan(readings2)
    let id2 = nextScanId
    nextScanId += 1
    let now2 = input.runningTime()
    let base2 = nextScanSlot * 6
    scanMemory[base2] = id2
    scanMemory[base2 + 1] = now2
    for (let direction2 = 0; direction2 < 4; direction2++) {
        scanMemory[base2 + 2 + direction2] = readings2[direction2]
    }
    nextScanSlot = (nextScanSlot + 1) % MAX_SAVED_SCANS
    savedScanCount = Math.min(MAX_SAVED_SCANS, savedScanCount + 1)
    if (!serialHeaderSent) {
        serial.writeLine("scan_id,time_ms,front_cm,right_cm,back_cm,left_cm,similar_scan_id")
        serialHeaderSent = true
    }
    
    let scanLine = "" + ("" + id2) + "," + ("" + now2) + "," + ("" + readings2[0]) + "," + ("" + readings2[1]) + "," + ("" + readings2[2]) + "," + ("" + readings2[3]) + "," + ("" + similarId)
    serial.writeLine(scanLine)
    queueBLE("SCAN," + scanLine)
    if (flashReady && !flashFull) {
        if (pendingFlashRows.length >= MAX_SAVED_SCANS) {
            pendingFlashRows.shift()
            queueBLE("FLASH,QUEUE_OVERFLOW")
        }
        
        pendingFlashRows.push(scanLine)
    }
    
}

//  Read in four directions, turning the WHOLE robot, then approximately
//  restore its initial heading. Keep ample space around it for turning.
function scanPlace(): number[] {
    let distance2: number;
    
    let readings3 : number[] = []
    dockMode = 4
    for (let direction3 = 0; direction3 < 4; direction3++) {
        distance2 = stopAndCheck()
        if (!running) {
            return []
        }
        
        readings3.push(distance2)
        //  Unknown is not permission to pivot, especially in the startup scan.
        if (distance2 <= 0) {
            reportStop("NO_FORWARD_ECHO")
            return []
        }
        
        if (distance2 <= PIVOT_STOP_CM) {
            reportStop("TOO_CLOSE_TO_TURN")
            return []
        }
        
        turnRight()
        if (!running) {
            return []
        }
        
        //  v2.22: a verified weak turn invalidates cardinal labelling.
        if (lastPivotWeak) {
            serial.writeLine("SCAN,WEAK_TURN,ABORT")
            return []
        }
        
    }
    rememberScan(readings3)
    motorHandover()
    return readings3
}

function looksLikeHome(readings4: number[]): boolean {
    let totalError: number;
    let largestError: number;
    let compared2: number;
    let observed2: number;
    let error: number;
    
    if (!homeKnown || readings4.length != 4) {
        return false
    }
    
    for (let rotation2 = 0; rotation2 < 4; rotation2++) {
        totalError = 0
        largestError = 0
        compared2 = 0
        for (let j = 0; j < 4; j++) {
            observed2 = readings4[(j + rotation2) % 4]
            if (observed2 > 0 && homeDistances[j] > 0) {
                error = Math.abs(observed2 - homeDistances[j])
                totalError += error
                largestError = Math.max(largestError, error)
                compared2 += 1
            }
            
        }
        if (compared2 >= 3 && totalError / compared2 <= 8 && largestError <= 15) {
            return true
        }
        
    }
    return false
}

function learnHome() {
    
    running = true
    hazards = false
    let readings5 = scanPlace()
    if (!running) {
        return
    }
    
    if (readings5.length != 4) {
        dockingFault()
        return
    }
    
    let validDirections = 0
    for (let k = 0; k < 4; k++) {
        if (readings5[k] > 0) {
            validDirections += 1
        }
        
    }
    if (validDirections < 3) {
        reportStop("HOME_NEEDS_3_ECHOES")
        return
    }
    
    homeDistances = readings5
    homeKnown = true
    stopExploring()
    stopReason = "HOME_SAVED"
    queueBLE("HOME SAVED")
}

function searchForHome() {
    let readings6: number[];
    let turns: number;
    let turn: number;
    let ahead2: number;
    
    if (!homeKnown) {
        dockingFault()
        return
    }
    
    running = true
    hazards = false
    let deadline4 = input.runningTime() + 90000
    //  A bounded wander, NOT a complete exploration or shortest-path return.
    let attempt2 = 0
    while (attempt2 < 8 && running && input.runningTime() < deadline4) {
        readings6 = scanPlace()
        if (!running) {
            return
        }
        
        if (readings6.length != 4) {
            dockingFault()
            return
        }
        
        if (looksLikeHome(readings6)) {
            stopExploring()
            dockMode = 2
            led.stopAnimation()
            return
        }
        
        dockMode = 1
        //  Break up repeated paths by occasionally choosing a new heading.
        turns = randint(0, 1)
        turn = 0
        while (turn < turns && running) {
            turnRight()
            turn += 1
        }
        ahead2 = stopAndCheck()
        if (!running) {
            return
        }
        
        if (ahead2 <= 0) {
            dockingFault()
            return
        }
        
        if (ahead2 > NAV_CLEAR_CM) {
            if (!forwardOneCell()) {
                if (dockMode != 0) {
                    dockingFault()
                }
                
                return
            }
            
        } else {
            turnRight()
        }
        
        attempt2 += 1
    }
    if (running) {
        dockingFault()
    }
    
}

//  Approach only the object straight ahead. Never claim it is the caller.
//  Short bursts, fresh stationary checks, and a fixed total movement limit.
function comeCloser() {
    let distance3: number;
    let deadline5: any;
    let ahead3: number;
    
    hazards = false
    running = true
    indicatingRight = false
    //  Give a visible pause before any movement.
    if (!waitWhileRunning(700)) {
        stopExploring()
        return
    }
    
    for (let burst = 0; burst < 8; burst++) {
        distance3 = stopAndCheck()
        if (!running || distance3 <= COME_STOP_CM || distance3 > COME_MAX_CM) {
            break
        }
        
        deadline5 = input.runningTime() + 120
        while (running && input.runningTime() < deadline5) {
            ahead3 = currentDistance()
            if (ahead3 <= COME_STOP_CM || ahead3 > COME_MAX_CM) {
                stopExploring()
                return
            }
            
            setWheels(COME_SPEED, COME_SPEED)
            basic.pause(CONTROL_TICK_MS)
        }
        setWheels(0, 0)
        if (!running) {
            break
        }
        
    }
    stopExploring()
}

//  A small trend detector. Ignore unknowns, out-of-range values and jumps
//  that do not roughly progress away. This is a heuristic, not identification.
function recedingTarget(first: number, middle: number, last: number): boolean {
    if (first <= 0 || middle <= 0 || last <= FOLLOW_START_CM) {
        return false
    }
    
    if (first > FOLLOW_MAX_CM || middle > FOLLOW_MAX_CM || last > FOLLOW_MAX_CM) {
        return false
    }
    
    return last - first >= FOLLOW_MOTION_CM && middle >= first - 2 && last >= middle - 2
}

function loseFollowTarget() {
    
    //  Schedule only one search for a previously acquired target. An initial
    //  lack of motion must not start repeated left/right searching.
    if (followTargetLocked && followEnabled && running && !followSearchBusy) {
        followSearchReference = followLastRange
        followSearchRequested = followSearchReference > 0
    }
    
    setWheels(0, 0)
    followTargetLocked = false
    followCruising = false
    followLastRange = 0
    stopReason = "WATCHING_FOR_MOTION"
}

function followPeekTurn(left4: boolean, duration2: number): boolean {
    
    setWheels(0, 0)
    if (!running || !followEnabled) {
        return false
    }
    
    let near = currentDistance()
    if (near > 0 && near <= PIVOT_STOP_CM) {
        reportStop("TOO_CLOSE_TO_TURN")
        return false
    }
    
    indicatingLeft = left4
    indicatingRight = !left4
    headlights()
    if (!waitWhileRunning(80)) {
        return false
    }
    
    if (left4) {
        microsoftSteerWheels(-200, TURN_SPEED)
    } else {
        microsoftSteerWheels(200, TURN_SPEED)
    }
    
    let completed = waitWhileRunning(duration2)
    setWheels(0, 0)
    indicatingLeft = false
    indicatingRight = false
    headlights()
    return completed && running && followEnabled
}

function followCandidate(distance4: number) {
    return distance4 > FOLLOW_STOP_CM && distance4 <= FOLLOW_MAX_CM && followSearchReference > 0 && Math.abs(distance4 - followSearchReference) <= 25
}

function readTargetProfile(): number[] {
    
    setWheels(0, 0)
    if (!running || !followEnabled) {
        return []
    }
    
    let centre = stopAndCheck()
    if (!running || centre < 30 || centre > 120) {
        return []
    }
    
    if (!followPeekTurn(true, FOLLOW_SEARCH_TURN_MS)) {
        return []
    }
    
    let left5 = stopAndCheck()
    if (!running) {
        return []
    }
    
    if (left5 > 0 && left5 <= STOP_CM) {
        reportStop("PROFILE_TOO_CLOSE")
        return []
    }
    
    if (!followPeekTurn(false, FOLLOW_SEARCH_TURN_MS * 2)) {
        return []
    }
    
    let right3 = stopAndCheck()
    if (!running) {
        return []
    }
    
    if (right3 > 0 && right3 <= STOP_CM) {
        reportStop("PROFILE_TOO_CLOSE")
        return []
    }
    
    if (!followPeekTurn(true, FOLLOW_SEARCH_TURN_MS)) {
        return []
    }
    
    let finalCentre = stopAndCheck()
    if (!running || !followEnabled) {
        return []
    }
    
    if (finalCentre > 0 && finalCentre <= STOP_CM) {
        reportStop("PROFILE_TOO_CLOSE")
        return []
    }
    
    //  Unknown echoes and moving/inconsistent centres cannot form a profile.
    if (left5 <= 0 || right3 <= 0 || finalCentre <= 0 || Math.abs(finalCentre - centre) > 10) {
        return []
    }
    
    return [left5, finalCentre, right3]
}

function profileDifference(a: number[], b: number[]): number {
    return Math.max(Math.abs(a[0] - a[1] - (b[0] - b[1])), Math.abs(a[2] - a[1] - (b[2] - b[1])))
}

function similarTargetProfile(candidate: number[]): boolean {
    let old2: number[];
    if (targetProfile.length != 3) {
        return true
    }
    
    if (candidate.length != 3) {
        return false
    }
    
    //  Never let gradual updates wander arbitrarily far from the first view.
    if (profileDifference(candidate, targetProfile) > 25) {
        return false
    }
    
    if (targetProfileBank.length == 0) {
        return profileDifference(candidate, targetProfile) <= 15
    }
    
    let base3 = 0
    while (base3 < targetProfileBank.length) {
        old2 = [targetProfileBank[base3], targetProfileBank[base3 + 1], targetProfileBank[base3 + 2]]
        if (profileDifference(candidate, old2) <= 15) {
            return true
        }
        
        base3 += 3
    }
    return false
}

function rememberTargetView(view: number[], newTarget: boolean) {
    let old3: number[];
    
    if (view.length != 3) {
        return
    }
    
    for (let l = 0; l < 3; l++) {
        if (!(view[l] > 0 && view[l] <= 500)) {
            return
        }
        
    }
    if (view[1] < 30 || view[1] > 120) {
        return
    }
    
    if (!newTarget && targetProfile.length != 3) {
        return
    }
    
    if (newTarget) {
        targetProfile = [view[0], view[1], view[2]]
        targetProfileBank = []
    } else if (!similarTargetProfile(view)) {
        return
    }
    
    let base4 = 0
    while (base4 < targetProfileBank.length) {
        old3 = [targetProfileBank[base4], targetProfileBank[base4 + 1], targetProfileBank[base4 + 2]]
        if (profileDifference(view, old3) <= 3 && Math.abs(view[1] - old3[1]) <= 5) {
            return
        }
        
        base4 += 3
    }
    if (targetProfileBank.length >= MAX_TARGET_VIEWS * 3) {
        for (let m = 0; m < 3; m++) {
            targetProfileBank.shift()
        }
    }
    
    for (let n = 0; n < 3; n++) {
        targetProfileBank.push(view[n])
    }
}

function searchNearbyForTarget() {
    let duration3: number;
    let distance5: number;
    let confirmed: number;
    let candidateProfile: number[];
    
    followSearchRequested = false
    if (!running || !followEnabled) {
        return
    }
    
    followSearchBusy = true
    dockMode = 4
    stopReason = "SEARCHING_NEARBY"
    //  Left of original heading, then across to the right. If no plausible
    //  echo appears, approximately restore the original heading and wait.
    for (let side = 0; side < 2; side++) {
        duration3 = side == 0 ? FOLLOW_SEARCH_TURN_MS : FOLLOW_SEARCH_TURN_MS * 2
        if (!followPeekTurn(side == 0, duration3)) {
            followSearchBusy = false
            return
        }
        
        distance5 = stopAndCheck()
        if (!running || !followEnabled) {
            followSearchBusy = false
            return
        }
        
        confirmed = 0
        if (followCandidate(distance5)) {
            confirmed = stopAndCheck()
            if (!running || !followEnabled) {
                followSearchBusy = false
                return
            }
            
        }
        
        if (followCandidate(distance5) && followCandidate(confirmed) && Math.abs(confirmed - distance5) <= 10) {
            distance5 = Math.min(distance5, confirmed)
            if (targetProfile.length == 3) {
                candidateProfile = readTargetProfile()
                if (!running || !followEnabled) {
                    followSearchBusy = false
                    return
                }
                
                if (!similarTargetProfile(candidateProfile)) {
                    continue
                }
                
                distance5 = candidateProfile[1]
                if (!followCandidate(distance5)) {
                    continue
                }
                
                rememberTargetView(candidateProfile, false)
            }
            
            followTargetLocked = true
            followCruising = false
            followLastRange = distance5
            followSearchBusy = false
            dockMode = 0
            stopReason = "POSSIBLE_TARGET_FOUND"
            saveParkedFollowReading(distance5)
            return
        }
        
    }
    if (running && followEnabled) {
        followPeekTurn(true, FOLLOW_SEARCH_TURN_MS)
    }
    
    followSearchBusy = false
    dockMode = 0
    if (running) {
        stopReason = "WATCHING_FOR_MOTION"
    }
    
}

function saveParkedFollowReading(distance6: number) {
    
    if (distance6 > 0 && lastMotorLeft == 0 && lastMotorRight == 0 && input.runningTime() - lastFollowSavedAt >= 5000) {
        rememberScan([distance6, 0, 0, 0])
        lastFollowSavedAt = input.runningTime()
    }
    
}

function followWatchStep() {
    let first2: number;
    let middle2: number;
    let last2: number;
    let learned: number[];
    
    if (!running || !followEnabled) {
        return
    }
    
    if (followSearchRequested) {
        searchNearbyForTarget()
        return
    }
    
    if (!followTargetLocked) {
        setWheels(0, 0)
        stopReason = "WATCHING_FOR_MOTION"
        if (!waitWhileRunning(120)) {
            return
        }
        
        first2 = nextDistance()
        if (!waitWhileRunning(100)) {
            return
        }
        
        middle2 = nextDistance()
        if (!waitWhileRunning(100)) {
            return
        }
        
        last2 = nextDistance()
        if (!running || !followEnabled) {
            return
        }
        
        if (!recedingTarget(first2, middle2, last2)) {
            basic.pause(20)
            return
        }
        
        followTargetLocked = true
        followCruising = false
        followLastRange = last2
        saveParkedFollowReading(last2)
        targetProfile = []
        targetProfileBank = []
        followSearchBusy = true
        dockMode = 4
        learned = readTargetProfile()
        if (!running || !followEnabled) {
            return
        }
        
        followSearchBusy = false
        dockMode = 0
        if (learned.length == 3) {
            rememberTargetView(learned, true)
            followLastRange = learned[1]
            queueBLE("PROFILE,SAVED," + ("" + learned[0]) + "," + ("" + learned[1]) + "," + ("" + learned[2]))
        }
        
    }
    
    let distance7 = currentDistance()
    if (distance7 <= 0 || distance7 > FOLLOW_MAX_CM) {
        loseFollowTarget()
        basic.pause(30)
        return
    }
    
    //  A large positive jump may be a wall behind a target that moved away
    //  sideways. Give up the lock rather than chasing the background.
    if (followLastRange > 0 && distance7 - followLastRange > 35) {
        loseFollowTarget()
        return
    }
    
    followLastRange = distance7
    if (distance7 <= FOLLOW_STOP_CM) {
        followCruising = false
        setWheels(0, 0)
        stopReason = "FOLLOW_GAP_REACHED"
        saveParkedFollowReading(distance7)
        basic.pause(40)
        return
    }
    
    if (!followCruising && distance7 < FOLLOW_START_CM) {
        setWheels(0, 0)
        stopReason = "FOLLOW_GAP_REACHED"
        basic.pause(40)
        return
    }
    
    followCruising = true
    //  Lower the command near the desired gap. Respect the selected maximum,
    //  with a 60% ceiling in following mode (open roaming can use up to 100%).
    let maximum = Math.min(driveSpeed, 60)
    maximum = Math.min(maximum, frontPowerLimit(distance7))
    let requested = Math.round(35 + (distance7 - FOLLOW_STOP_CM) * 0.5)
    let speed = Math.min(maximum, Math.max(40, requested))
    if (running && followEnabled) {
        stopReason = "FOLLOWING_TARGET"
        //  Slow down immediately, but step up gently while already moving.
        if (lastMotorLeft > 0 && lastMotorLeft == lastMotorRight && speed > lastMotorLeft) {
            if (input.runningTime() < nextFollowAccelerationAt) {
                speed = lastMotorLeft
            } else {
                speed = Math.min(speed, lastMotorLeft + 5)
                nextFollowAccelerationAt = input.runningTime() + 120
            }
            
        } else if (lastMotorLeft <= 0) {
            nextFollowAccelerationAt = input.runningTime() + 120
        }
        
        setWheels(speed, speed)
    }
    
    //  Do not stop the wheels just because this update ends. The shared sonar
    //  task continues measuring; the next update adjusts the same movement.
    basic.pause(20)
}

//  no larger distance-based speed gates
function baseFrontPowerLimit(distance8: number): number {
    if (distance8 <= 0 || distance8 <= STOP_CM) {
        return 0
    }
    
    return normalForwardCeiling()
}

function frontPowerLimit(distance9: number): number {
    
    let limit = baseFrontPowerLimit(distance9)
    if (userSpeedControl) {
        return limit
    }
    
    if (running && !followEnabled && collisionRiskConfirmed() && input.runningTime() < collisionCautionUntil) {
        limit = Math.min(limit, collisionCautionPower)
    }
    
    if (running && !followEnabled && neuralStuckConfirmed() && input.runningTime() < nnCautionUntil) {
        limit = Math.min(limit, nnCautionPower)
    }
    
    if (running && !followEnabled && earlyRiskConfirmed() && input.runningTime() < earlyCautionUntil) {
        limit = Math.min(limit, earlyCautionPower)
    }
    
    return limit
}

function roamingApproachPower(distance10: number): number {
    
    let cap = frontPowerLimit(distance10)
    if (!followEnabled && input.runningTime() < detourCruiseUntil) {
        cap = Math.min(cap, 25)
    }
    
    return cap
}

function applyFrontSpeedLimit() {
    
    if (!running || lastMotorLeft <= 0 || lastMotorLeft != lastMotorRight) {
        return
    }
    
    let distance11 = currentDistance()
    if (distance11 <= 0) {
        queueRoamingExitScan("NO_FORWARD_ECHO")
        return
    }
    
    if (distance11 <= STOP_CM) {
        reportStop("OBJECT_AHEAD")
        return
    }
    
    let limit2 = followEnabled ? roamingApproachPower(distance11) : adaptiveRequestedPower(distance11)
    if (limit2 < lastMotorLeft) {
        setWheels(limit2, limit2)
    }
    
}

function roamCruiseStep() {
    
    if (checkRememberedApproach()) {
        return
    }
    
    if (bypassActive && running && !followEnabled) {
        runBypassStep()
        return
    }
    
    if (!running || followEnabled) {
        return
    }
    
    let distance12 = currentDistance()
    if (sadCruisePrime) {
        distance12 = primeSadCruisePower()
        if (!running) {
            return
        }
        
    }
    
    if (distance12 <= 0) {
        queueRoamingExitScan("NO_FORWARD_ECHO")
        return
    }
    
    if (distance12 <= ROAM_AVOID_CM) {
        reportStop("OBJECT_AHEAD")
        return
    }
    
    if (distance12 <= ADAPTIVE_BOOST_MIN_CM) {
        //  Driving closer is not evidence of a clear escape. Do not refill
        //  the reverse budget merely by crawling near an obstacle.
        clearCruiseSince = -1
        clearEscapeEvidenceRange = 0
    } else if (clearCruiseSince < 0) {
        clearCruiseSince = input.runningTime()
        clearEscapeEvidenceRange = distance12
    }
    
    //  Forget the trouble only after sustained commanded clear cruising.
    //  This is elapsed driving time, NOT proof that the wheels made progress.
    if (clearCruiseSince >= 0 && input.runningTime() - clearCruiseSince >= 4000) {
        recentExitFailures = 0
        if (Math.abs(distance12 - clearEscapeEvidenceRange) >= 8) {
            finishEscapeAttempt("PROGRESS")
            rapidReblockUntil = 0
            rapidReblockCount = 0
            if (lastCheckedExitRange > 0 && input.runningTime() - lastCheckedExitAt <= 15000) {
                rememberExitChoice(lastCheckedExitRange, lastCheckedExitLeft, true, lastCheckedExitHeading)
                lastCheckedExitRange = 0
                lastCheckedExitHeading = -1
            }
            
            escapeAttemptCount = 0
            hazardEscapeUsed = false
        }
        
    }
    
    let cruisingPower = !userSpeedControl && recentExitFailures >= 2 ? Math.min(driveSpeed, 40) : normalForwardCeiling()
    cruisingPower = Math.min(cruisingPower, adaptiveRequestedPower(distance12))
    if (input.runningTime() < detourCruiseUntil) {
        cruisingPower = Math.min(cruisingPower, 25)
    }
    
    if (roamStepStartedAt < 0) {
        roamStepStartedAt = input.runningTime()
        roamStepSpeed = cruisingPower
    }
    
    let stepDuration = Math.round(FORWARD_MS * CALIBRATION_SPEED / roamStepSpeed)
    if (input.runningTime() - roamStepStartedAt >= stepDuration) {
        moves += 1
        recoveryAttempts = 0
        roamStepStartedAt = input.runningTime()
        roamStepSpeed = cruisingPower
    }
    
    if (!autonomousEnabled && moves >= MAX_MOVES) {
        reportStop("RUN_LIMIT")
        return
    }
    
    stopReason = "FORWARD_REQUESTED_UNVERIFIED"
    cruisingPower = userCruiseRamp(cruisingPower)
    setWheels(cruisingPower, cruisingPower)
    if (input.runningTime() - lastCruiseSavedAt >= 2000) {
        //  RAM and BLE immediately; actual flash write waits until stopped.
        rememberScan([distance12, 0, 0, 0])
        lastCruiseSavedAt = input.runningTime()
    }
    
}

//  ---------- BUTTON TOGGLES ----------
function cycleSpeed() {
    selectSpeedLevel(speedLevel % 5 + 1)
}

function selectSpeedLevel(level2: number) {
    
    if (level2 < 1 || level2 > 5 || Math.round(level2) != level2) {
        return
    }
    
    if (fixedAutoForward()) {
        //  Full normal AUTO was explicitly requested. Do not display a lower
        //  level while silently driving at 100. A/A+B/STOP remain immediate.
        motorPowerDisplayUntil = input.runningTime() + 2500
        led.stopAnimation()
        queueBLE("SPEED,100,AUTO_POWER,100,LEVEL,5")
        queueBLE("SPEED_CONTROL,AUTO_FIXED_100,AI_SPEED,OFF")
        return
    }
    
    speedLevel = level2
    driveSpeed = speedPowers[speedLevel - 1]
    markSettingsChanged()
    adaptiveForwardPower = Math.min(adaptiveForwardPower, driveSpeed)
    applyFrontSpeedLimit()
    if (remoteManual) {
        remoteDriveStep()
    }
    
    motorPowerDisplayUntil = input.runningTime() + 2500
    led.stopAnimation()
    queueBLE("SPEED," + ("" + normalForwardCeiling()) + ",AUTO_POWER," + ("" + (fixedAutoForward() ? 100 : (userSpeedControl ? driveSpeed : adaptiveForwardPower))) + ",LEVEL," + ("" + activeSpeedLevel()))
    queueBLE("PREF," + ("" + activeSpeedLevel()) + ",SAVE," + preferenceSaveStatus())
}

input.onButtonPressed(Button.A, function on_button_pressed_a() {
    //  RC is armed explicitly through its supervised browser session only.
    bleStopAll()
})
input.onButtonPressed(Button.AB, function on_button_pressed_ab() {
    //  Always stop/cancel; never starts a mode or motor movement.
    bleStopAll()
})
input.onButtonPressed(Button.B, function on_button_pressed_b() {
    
    let now3 = input.runningTime()
    if (bPending && now3 - firstBPressAt <= DOUBLE_PRESS_MS) {
        bPending = false
        showMph = !showMph
        led.stopAnimation()
        basic.clearScreen()
    } else {
        if (bPending) {
            cycleSpeed()
        }
        
        bPending = true
        firstBPressAt = now3
    }
    
})
basic.forever(function on_forever() {
    
    if (bPending && input.runningTime() - firstBPressAt > DOUBLE_PRESS_MS) {
        bPending = false
        cycleSpeed()
    }
    
    basic.pause(10)
})
clearMap()
headlights()
led.setBrightness(255)
basic.showIcon(IconNames.Yes, 0)
initialiseScanStorage()
basic.forever(function on_forever2() {
    updateAutomaticHeadlights()
    basic.pause(250)
})
//  Refresh indicators independently without blocking the stop button.
basic.forever(function on_forever3() {
    headlights()
    basic.pause(50)
})
//  Immediate stop happens in this function. Reversing is deferred to the
//  navigation task, never performed from the sonar sampler.
function rememberExitChoice(range2: number, left6: boolean, clear: boolean, contextHeading: number = -1000) {
    let removeAt: number;
    let o: number;
    let p: number;
    if (!(range2 > PIVOT_STOP_CM && range2 <= 180)) {
        return
    }
    
    let heading2 = contextHeading == -1000 ? (compassTurnBusy ? compassStartHeading : scanContextHeading) : contextHeading
    if (!clear) {
        requestPipFace(4, 700)
        rememberFailedDirection(range2, left6, heading2)
    }
    
    if (exitChoiceMemory.length >= MAX_EXIT_CHOICES * 5) {
        //  Prefer evicting neutral checks, not evidenced progress/failures.
        removeAt = 0
        o = 0
        while (o < exitChoiceMemory.length) {
            if (exitChoiceMemory[o + 2] == 2) {
                removeAt = o
                break
            }
            
            o += 5
        }
        p = removeAt + 5
        while (p < exitChoiceMemory.length) {
            exitChoiceMemory[p - 5] = exitChoiceMemory[p]
            p += 1
        }
        for (let q = 0; q < 5; q++) {
            _py.py_array_pop(exitChoiceMemory)
        }
    }
    
    exitChoiceMemory.push(range2)
    exitChoiceMemory.push(left6 ? 1 : 0)
    exitChoiceMemory.push(clear ? 1 : 0)
    exitChoiceMemory.push(input.runningTime())
    exitChoiceMemory.push(heading2)
}

function preferredExitLeft(range3: number): boolean {
    let queryHeading: number;
    let base5: number;
    let age: number;
    let storedHeading: number;
    let headingKnown: any;
    let outcome: number;
    let baseScore: number;
    let score: number;
    let memoryHeading = compassTurnBusy ? compassStartHeading : scanContextHeading
    let failedLeft = failedDirectionCooling(range3, true, memoryHeading)
    let failedRight = failedDirectionCooling(range3, false, memoryHeading)
    if (failedLeft && !failedRight) {
        return false
    }
    
    if (failedRight && !failedLeft) {
        return true
    }
    
    //  A recent failure beats a pile of older positive examples. A fresh
    //  PROGRESS outcome can rehabilitate it; a clear echo alone cannot.
    let blockedLeft = routeDirectionCooling(range3, true)
    let blockedRight = routeDirectionCooling(range3, false)
    if (blockedLeft && !blockedRight) {
        return false
    }
    
    if (blockedRight && !blockedLeft) {
        return true
    }
    
    let freshLeft = latestDirectionalOutcome(range3, true)
    let freshRight = latestDirectionalOutcome(range3, false)
    if (freshLeft == 0 && freshRight != 0) {
        return false
    }
    
    if (freshRight == 0 && freshLeft != 0) {
        return true
    }
    
    let leftScore = 0
    let rightScore = 0
    let now4 = input.runningTime()
    if (range3 > PIVOT_STOP_CM && range3 <= 180) {
        queryHeading = compassTurnBusy ? compassStartHeading : scanContextHeading
        base5 = 0
        for (base5 = 0; base5 < exitChoiceMemory.length; base5 += 5) {
            age = now4 - exitChoiceMemory[base5 + 3]
            if (age < 0 || age > 180000 || Math.abs(exitChoiceMemory[base5] - range3) > 10) {
                continue
            }
            
            storedHeading = exitChoiceMemory[base5 + 4]
            headingKnown = queryHeading >= 0 && storedHeading >= 0
            if (headingKnown && Math.abs(compassDelta(storedHeading, queryHeading)) > 35) {
                continue
            }
            
            //  Provisional clearance is neutral. Actual progress earns credit;
            //  recent examples matter more than examples two minutes old.
            //  Unknown-heading matches are weak evidence (half weight).
            outcome = exitChoiceMemory[base5 + 2]
            baseScore = outcome == 1 ? 3 : (outcome == 0 ? -4 : 0)
            if (!headingKnown) {
                baseScore = outcome == 1 ? 1 : (outcome == 0 ? -2 : 0)
            }
            
            score = baseScore * (age < 60000 ? 2 : 1)
            if (exitChoiceMemory[base5 + 1] == 1) {
                leftScore += score
            } else {
                rightScore += score
            }
            
        }
    }
    
    if (leftScore != rightScore) {
        return leftScore > rightScore
    }
    
    return recentExitFailures >= 2 && recentExitFailures % 2 == 0
}

function rememberCheckedExit(range4: number, left7: boolean) {
    //  Happy means a candidate direction was accepted, not verified safe travel.
    requestPipFace(3, 700)
    
    rememberExitChoice(range4, left7, true)
    //  A clear echo is NOT proof of a successful escape. Keep it neutral
    //  until sustained cruising also changes the measured front distance.
    if (range4 > PIVOT_STOP_CM && range4 <= 180 && exitChoiceMemory.length >= 5) {
        exitChoiceMemory[exitChoiceMemory.length - 3] = 2
    }
    
    lastCheckedExitHeading = compassTurnBusy ? compassStartHeading : scanContextHeading
    if (escapeAttemptActive) {
        queueEscapeEvent("CHECKED_CLEAR", left7 ? "LEFT" : "RIGHT")
    }
    
    lastCheckedExitRange = range4
    lastCheckedExitLeft = left7
    lastCheckedExitAt = input.runningTime()
}

function queueRoamingExitScan(reason4: string) {
    let now5: number;
    let blameNow: number;
    let progressed: boolean;
    let now6: number;
    
    //  Ignore stale background requests once stopped; do not rearm a latched
    //  fault or a manual stop just because another sensor task calls here.
    if (!running) {
        return
    }
    
    //  A recently checked clear route is not grounds for another flat-sonar
    //  stuck guess immediately. This never gates actual sonar hazard stops,
    //  collision forecasts, early closing-risk checks or user commands.
    if (sadRecheckPolicyActive() && reason4 == "POSSIBLY_STUCK" && input.runningTime() < sadStuckCooldownUntil) {
        return
    }
    
    if (bypassActive && (reason4 == "PATH_BLOCKED" || reason4 == "BYPASS_REBLOCKED")) {
        reason4 = "BYPASS_REBLOCKED"
        bypassReplanContext = bypassContextRange
        now5 = input.runningTime()
        //  Never call a rejected pre-move check a failed movement attempt.
        if (bypassMoveIssued && bypassSteps <= 1 && now5 - bypassStartedAt <= 1800) {
            rapidReblockCount = now5 < rapidReblockUntil ? Math.min(2, rapidReblockCount + 1) : 1
            rapidReblockUntil = now5 + 12000
            serial.writeLine("BRAIN,RAPID_REBLOCK,CAUTION," + ("" + rapidReblockCount))
        }
        
    }
    
    let wasRoaming = running && !playModeActive && !followEnabled && !followModeSelected
    let routeFailure = wasRoaming && reason4 != "REMEMBERED_APPROACH" && reason4 != "EARLY_PATH_RISK" && reason4 != "COLLISION_RISK" && reason4 != "NO_FORWARD_ECHO"
    if (routeFailure) {
        if (lastCheckedExitRange > 0 && input.runningTime() - lastCheckedExitAt <= 15000) {
            //  v2.22: only blame the checked exit when the robot made no
            //  cruise progress after taking it (same 4s/8cm thresholds
            //  roamCruiseStep uses to upgrade to PROGRESS). A good exit
            //  that led to a new obstacle after real progress is not
            //  penalised as a bad exit.
            blameNow = input.runningTime()
            progressed = clearCruiseSince >= 0 && blameNow - clearCruiseSince >= 4000 && Math.abs(currentDistance() - clearEscapeEvidenceRange) >= 8
            serial.writeLine("MEM,EXIT_BLAME," + ("" + (progressed ? 0 : 1)) + ",PROGRESSED," + ("" + (progressed ? 1 : 0)))
            rememberExitChoice(lastCheckedExitRange, lastCheckedExitLeft, progressed, lastCheckedExitHeading)
            finishEscapeAttempt(progressed ? "PROGRESS" : "FAILED")
            lastCheckedExitRange = 0
            lastCheckedExitHeading = -1
        }
        
        now6 = input.runningTime()
        recentExitFailures = now6 - lastExitTroubleAt <= 12000 ? recentExitFailures + 1 : 1
        lastExitTroubleAt = now6
        clearCruiseSince = -1
    }
    
    let canRetry = wasRoaming && reason4 != "NO_FORWARD_ECHO" && escapeAttemptCount < MAX_ESCAPE_ATTEMPTS && recentExitFailures < 4
    if (routeFailure && recentExitFailures >= 4) {
        reason4 = "REPEATED_PATH_FAILURE"
    }
    
    reportStop(reason4)
    if (reason4 == "OBJECT_AHEAD" && hazardEscapePending) {
        return
    }
    
    if (canRetry) {
        obstacleRecoveryRequested = true
        queuedExitReason = reason4
        hazards = false
        dockMode = 4
        stopReason = "WAITING_TO_SCAN"
    }
    
}

function stopForKnownObstacle(reason5: string) {
    queueRoamingExitScan(reason5)
}

function resumeAfterExitScan(distance13: number) {
    
    if (distance13 <= requiredExitClearance()) {
        reportStop("NO_CLEAR_EXIT")
        return
    }
    
    if (sadRecheckPolicyActive()) {
        sadStuckCooldownUntil = input.runningTime() + SAD_STUCK_RECHECK_COOLDOWN_MS
        sadCruiseEvidenceSince = -1
        sadCruiseEvidenceSequence = -1
    }
    
    let previousMoves2 = moves
    clearMap()
    moves = previousMoves2
    dockMode = 0
    hazards = false
    stopReason = "CLEAR_PATH_FOUND"
    bypassActive = running && !followEnabled && !followModeSelected
    bypassMoveIssued = false
    adaptiveForwardPower = Math.min(adaptiveForwardPower, 25)
    clearAdaptiveEvidence()
    bypassSteps = 0
    bypassStartedAt = input.runningTime()
    bypassContextRange = lastCheckedExitRange > 0 ? lastCheckedExitRange : distance13
    rememberScan([distance13, 0, 0, 0])
    motorHandover()
    queueBLE("PATH,CLEAR")
}

//  A bounded side-to-side fan, not a full-circle spin. Timed angles are
//  approximate: these legacy scan pivots remain timed; only stuck half-turns use compass feedback.
//  Recheck available front sonar during each slow pivot as well as after it.
//  This cannot measure side/rear clearance or guarantee a collision-free turn.
function waitForAvoidanceTurn(milliseconds2: number): boolean {
    let range5: number;
    let power: number;
    
    let turnEpoch = controlEpoch
    let startedTurn = input.runningTime()
    let deadline6 = startedTurn + milliseconds2
    while (running && turnEpoch == controlEpoch && input.runningTime() < deadline6) {
        basic.pause(10)
        if (!running || turnEpoch != controlEpoch) {
            return false
        }
        
        range5 = currentDistance()
        if (range5 <= 0) {
            reportStop("NO_FORWARD_ECHO")
            return false
        }
        
        if (range5 <= STOP_CM) {
            reportStop("OBJECT_AHEAD")
            return false
        }
        
        if (range5 <= PIVOT_STOP_CM) {
            reportStop("MORE_TURN_CLEARANCE_NEEDED")
            return false
        }
        
        if (smoothAutonomousDrive() && !compassTurnBusy && lastMotorLeft * lastMotorRight < 0) {
            power = Math.min(checkedAutoTurnPower(), 12 + Math.idiv(input.runningTime() - startedTurn, 6))
            setWheels(lastMotorLeft < 0 ? -power : power, lastMotorRight < 0 ? -power : power)
        }
        
    }
    return running && turnEpoch == controlEpoch
}

function checkedEscapePivot(left8: boolean): boolean {
    
    setWheels(0, 0)
    if (!running || followEnabled) {
        return false
    }
    
    let near2 = currentDistance()
    if (near2 <= 0) {
        reportStop("NO_FORWARD_ECHO")
        return false
    }
    
    if (near2 <= PIVOT_STOP_CM) {
        reportStop(near2 <= STOP_CM ? "OBJECT_AHEAD" : "MORE_TURN_CLEARANCE_NEEDED")
        return false
    }
    
    indicatingLeft = left8
    indicatingRight = !left8
    headlights()
    if (!waitWhileRunning(80)) {
        return false
    }
    
    near2 = currentDistance()
    if (near2 <= 0) {
        reportStop("NO_FORWARD_ECHO")
        return false
    }
    
    if (near2 <= PIVOT_STOP_CM) {
        reportStop(near2 <= STOP_CM ? "OBJECT_AHEAD" : "MORE_TURN_CLEARANCE_NEEDED")
        return false
    }
    
    //  Stopped directional checks remain; this pivot uses timing, not heading.
    let power2 = checkedAutoTurnPower()
    microsoftSteerWheels(left8 ? -200 : 200, smoothAutonomousDrive() ? Math.min(power2, 12) : power2)
    let finished4 = waitForAvoidanceTurn(smoothAutonomousDrive() ? 300 : Math.round(RIGHT_TURN_MS / 2 * TURN_SPEED / AVOID_TURN_SPEED))
    setWheels(0, 0)
    indicatingLeft = false
    indicatingRight = false
    headlights()
    if (!finished4 || !running) {
        return false
    }
    
    //  Compass is disabled; retain the established accepted timed-turn outcome.
    lastPivotWeak = false
    if (!running) {
        return false
    }
    
    //  Disabled compass always returns -1000; unreachable retry removed for space.
    return waitWhileRunning(40)
}

function scanForClearDirection(skipFront: boolean = false): boolean {
    let arc: number;
    let left9: boolean;
    let weak: boolean;
    
    setWheels(0, 0)
    if (!running || followEnabled) {
        return false
    }
    
    dockMode = 4
    hazards = false
    stopReason = "SCANNING_FOR_EXIT"
    let ahead4 = stopAndCheck()
    if (!running) {
        return false
    }
    
    if (ahead4 <= 0) {
        reportStop("NO_FORWARD_ECHO")
        return false
    }
    
    if (ahead4 <= STOP_CM) {
        reportStop("OBJECT_AHEAD")
        return false
    }
    
    if (!skipFront && ahead4 > requiredExitClearance()) {
        resumeAfterExitScan(ahead4)
        return true
    }
    
    if (ahead4 <= PIVOT_STOP_CM) {
        reportStop("MORE_TURN_CLEARANCE_NEEDED")
        return false
    }
    
    let contextRange = ahead4
    //  v2.22: heading context for exit memory (stopped, motors 0,0).
    scanContextHeading = scanEntryHeading()
    if (bothFailedDirectionsCooling(contextRange, scanContextHeading)) {
        reportStop("ESCAPE_BOTH_DIRECTIONS_COOLING")
        return false
    }
    
    let preferredLeft = preferredExitLeft(contextRange)
    //  v2.39: one optional, checked differential arc before the legacy fan.
    //  Ordinary front-clear cruising remains unchanged; this is an exit search.
    if (autonomousEnabled && !remoteManual && !followModeSelected && ahead4 >= 60) {
        arc = tryAutonomousExitArc(preferredLeft)
        if (!running || arc == -1) {
            return false
        }
        
        if (arc >= 60) {
            rememberCheckedExit(contextRange, preferredLeft)
            resumeAfterExitScan(arc)
            detourCruiseUntil = input.runningTime() + 1000
            nextAutoWatchAt = input.runningTime() + 12000
            return true
        }
        
        if (arc == -2) {
            //  An unsuccessful curve may still change heading/position. Start
            //  a NEW local fan context, not fictional old cardinal directions.
            ahead4 = stopAndCheck()
            if (!running) {
                return false
            }
            
            if (ahead4 <= 0) {
                reportStop("NO_FORWARD_ECHO")
                return false
            }
            
            if (ahead4 <= STOP_CM) {
                reportStop("OBJECT_AHEAD")
                return false
            }
            
            contextRange = ahead4
            scanContextHeading = scanEntryHeading()
            if (bothFailedDirectionsCooling(contextRange, scanContextHeading)) {
                reportStop("ESCAPE_BOTH_DIRECTIONS_COOLING")
                return false
            }
            
            preferredLeft = preferredExitLeft(contextRange)
        }
        
    }
    
    let position = 0
    //  Two half-turn steps toward the preferred side; four across to the
    //  opposite side; two back toward the starting heading if neither works.
    //  Every step stops for fresh sonar. Never drive while searching.
    let step = 0
    while (step < 8 && running) {
        left9 = step < 2 || step >= 6 ? preferredLeft : !preferredLeft
        if (!checkedEscapePivot(left9)) {
            return false
        }
        
        //  v2.22: a verified weak pivot did not look in a new direction;
        //  do not advance position or record a failure for it.
        weak = lastPivotWeak
        if (!weak) {
            position += left9 ? -1 : 1
        }
        
        ahead4 = stopAndCheck()
        if (!running) {
            return false
        }
        
        if (ahead4 <= 0) {
            reportStop("NO_FORWARD_ECHO")
            return false
        }
        
        if (ahead4 <= STOP_CM) {
            reportStop("OBJECT_AHEAD")
            return false
        }
        
        if (ahead4 <= PIVOT_STOP_CM) {
            reportStop("MORE_TURN_CLEARANCE_NEEDED")
            return false
        }
        
        if (ahead4 > requiredExitClearance() && (!skipFront || position != 0)) {
            if (position != 0) {
                rememberCheckedExit(contextRange, position < 0)
            }
            
            resumeAfterExitScan(ahead4)
            detourCruiseUntil = input.runningTime() + 1000
            nextAutoWatchAt = input.runningTime() + 12000
            return true
        }
        
        if (!weak && step == 1) {
            rememberExitChoice(contextRange, preferredLeft, false)
        }
        
        if (!weak && step == 5) {
            rememberExitChoice(contextRange, !preferredLeft, false)
        }
        
        step += 1
    }
    dockMode = 0
    return false
}

//  One bounded extension of a failed exit scan: four small stopped/checking
//  turns. No recursion, no additional reverse, and no new background motor task.
function retryBlockedTurns(): boolean {
    let before: number;
    let live: number;
    let beforeHeading5: number;
    let power3: number;
    let finished5: boolean;
    let delta5: number;
    let after2: number;
    
    setWheels(0, 0)
    if (!running || followEnabled) {
        return false
    }
    
    dockMode = 4
    hazards = false
    stopReason = "RETRYING_TURNS"
    let left10 = false
    let contextRange2 = 0
    let allWeak = true
    let attempt3 = 0
    while (attempt3 < 4 && running) {
        if (!waitWhileRunning(500)) {
            return false
        }
        
        before = stopAndCheck()
        if (!running) {
            return false
        }
        
        if (before <= 0) {
            reportStop("NO_FORWARD_ECHO")
            return false
        }
        
        if (before <= PIVOT_STOP_CM) {
            reportStop(before <= STOP_CM ? "OBJECT_AHEAD" : "MORE_TURN_CLEARANCE_NEEDED")
            return false
        }
        
        if (before > requiredExitClearance()) {
            if (contextRange2 > 0) {
                rememberCheckedExit(contextRange2, left10)
            }
            
            resumeAfterExitScan(before)
            detourCruiseUntil = input.runningTime() + 1000
            nextAutoWatchAt = input.runningTime() + 12000
            return true
        }
        
        if (contextRange2 == 0) {
            contextRange2 = before
            scanContextHeading = scanEntryHeading()
            if (bothFailedDirectionsCooling(contextRange2, scanContextHeading)) {
                reportStop("ESCAPE_BOTH_DIRECTIONS_COOLING")
                return false
            }
            
            left10 = preferredExitLeft(contextRange2)
        }
        
        indicatingLeft = left10
        indicatingRight = !left10
        headlights()
        if (!waitWhileRunning(80)) {
            return false
        }
        
        //  A new object may have entered during the pre-turn signal.
        live = currentDistance()
        if (live <= 0) {
            reportStop("NO_FORWARD_ECHO")
            return false
        }
        
        if (live <= PIVOT_STOP_CM) {
            reportStop(live <= STOP_CM ? "OBJECT_AHEAD" : "MORE_TURN_CLEARANCE_NEEDED")
            return false
        }
        
        beforeHeading5 = compassReady ? compassReadStopped() : -1
        power3 = checkedAutoTurnPower()
        microsoftSteerWheels(left10 ? -200 : 200, smoothAutonomousDrive() ? Math.min(power3, 12) : power3)
        finished5 = waitForAvoidanceTurn(smoothAutonomousDrive() ? 210 : Math.round(FOLLOW_SEARCH_TURN_MS * TURN_SPEED / AVOID_TURN_SPEED))
        setWheels(0, 0)
        indicatingLeft = false
        indicatingRight = false
        headlights()
        if (!finished5 || !running) {
            return false
        }
        
        //  v2.22: verify; one bounded retry if weak.
        delta5 = compassVerifyPivot(left10, beforeHeading5)
        if (!running) {
            return false
        }
        
        if (delta5 != -1000 && delta5 < 12) {
            serial.writeLine("COMPASS,VERIFY_RETRY," + ("" + (left10 ? "LEFT" : "RIGHT")) + "," + ("" + Math.round(delta5)))
            if (currentDistance() > PIVOT_STOP_CM) {
                microsoftSteerWheels(left10 ? -200 : 200, COMPASS_TURN_POWER)
                waitForAvoidanceTurn(COMPASS_PULSE_MS)
                setWheels(0, 0)
                waitWhileRunning(80)
                delta5 = compassVerifyPivot(left10, beforeHeading5)
                if (!running) {
                    return false
                }
                
            }
            
            if (delta5 != -1000 && delta5 < 12) {
                serial.writeLine("COMPASS,VERIFY_WEAK," + ("" + (left10 ? "LEFT" : "RIGHT")) + "," + ("" + Math.round(delta5)))
                lastPivotWeak = true
            } else {
                lastPivotWeak = false
            }
            
        } else {
            lastPivotWeak = false
        }
        
        //  Unavailable compass (-1000) counts as accepted (v2.21 behaviour).
        if (delta5 == -1000 || delta5 >= 12) {
            allWeak = false
        }
        
        after2 = stopAndCheck()
        if (!running) {
            return false
        }
        
        if (after2 <= 0) {
            reportStop("NO_FORWARD_ECHO")
            return false
        }
        
        if (after2 <= PIVOT_STOP_CM) {
            reportStop(after2 <= STOP_CM ? "OBJECT_AHEAD" : "MORE_TURN_CLEARANCE_NEEDED")
            return false
        }
        
        if (after2 > requiredExitClearance()) {
            rememberCheckedExit(contextRange2, left10)
            resumeAfterExitScan(after2)
            detourCruiseUntil = input.runningTime() + 1000
            nextAutoWatchAt = input.runningTime() + 12000
            return true
        }
        
        attempt3 += 1
    }
    //  v2.22: do not blame a direction the robot never verified turning to.
    if (running && !allWeak) {
        rememberExitChoice(contextRange2, left10, false)
    }
    
    return false
}

function findExitOrStop(skipFront2: boolean = false) {
    
    if (scanForClearDirection(skipFront2) || !running) {
        return
    }
    
    if (retryBlockedTurns() || !running) {
        return
    }
    
    //  Reverse only after the bounded checked searches fail.
    if (!reverseAndRecheck() || !running) {
        return
    }
    
    if (!scanForClearDirection() && running) {
        if (!retryBlockedTurns() && running) {
            reportStop("NO_CLEAR_EXIT")
        }
        
    }
    
}

function handleObstacleRetry() {
    
    if (!obstacleRecoveryRequested) {
        return
    }
    
    executeObstacleRetry()
    nnEscapeIndication = false
}

function executeObstacleRetry() {
    let attempt4: number;
    let checked: number;
    let checkedFront: number;
    
    if (sadRecheckPolicyActive()) {
        //  This is a limit on repeated RECHECK episodes, not a forward travel
        //  quota. No automatic reverse/restart is armed by this new fault.
        if (sadRecheckEpisodes >= SAD_RECHECK_LIMIT) {
            reportStop("SAD_RECHECK_LIMIT")
            return
        }
        
        sadRecheckEpisodes += 1
        sadCruiseEvidenceSince = -1
        sadCruiseEvidenceSequence = -1
    }
    
    let detour = gentleAvoidRequested
    gentleAvoidRequested = false
    let reason6 = queuedExitReason
    queuedExitReason = ""
    let scanOnly = stallScanOnlyRequested
    stallScanOnlyRequested = false
    resetStallWatch()
    obstacleRecoveryRequested = false
    running = true
    hazards = false
    dockMode = 4
    setWheels(0, 0)
    if (!waitWhileRunning(detour ? 150 : 1000)) {
        return
    }
    
    if (detour) {
        performGentleAvoidance()
        return
    }
    
    if (reason6 == "NO_FORWARD_ECHO") {
        attempt4 = 0
        while (attempt4 < 3 && running) {
            checked = stopAndCheck()
            if (!running) {
                return
            }
            
            if (checked > 0) {
                if (checked <= STOP_CM) {
                    reportStop("OBJECT_AHEAD")
                } else if (checked > requiredExitClearance()) {
                    resumeAfterExitScan(checked)
                } else {
                    findExitOrStop()
                }
                
                return
            }
            
            attempt4 += 1
        }
        if (running) {
            reportStop("NO_FORWARD_ECHO")
        }
        
        return
    }
    
    //  Compass removed: continue into bounded sonar/timed route checks.
    //  The measured front is not a usable route: fall through to the
    //  existing bounded checked-direction search, never a blind reverse.
    if (scanOnly && reason6 == "POSSIBLY_STUCK" && sadRecheckPolicyActive()) {
        //  The old scan-only path unconditionally skipped the current heading,
        //  forcing a pivot even when two NEW stopped echoes still show a usable
        //  forward route. Recheck front first; no wheel movement is measured.
        checkedFront = stopAndCheck()
        if (!running) {
            return
        }
        
        if (checkedFront <= 0) {
            reportStop("NO_FORWARD_ECHO")
            return
        }
        
        if (checkedFront <= STOP_CM) {
            reportStop("OBJECT_AHEAD")
            return
        }
        
        if (checkedFront <= PIVOT_STOP_CM) {
            reportStop("SAD_RECHECK_UNSAFE")
            return
        }
        
        if (checkedFront > requiredExitClearance()) {
            resumeAfterExitScan(checkedFront)
            serial.writeLine("SAD,FRONT_RECHECK_CLEAR,NO_PIVOT")
            queueBLE("SAD,FRONT_RECHECK_CLEAR,NO_PIVOT")
            return
        }
        
    }
    
    if (scanOnly) {
        //  An unchanged echo is NOT evidence that blind reversing is safe.
        //  Skip the original forward heading and look for another exit.
        if (!scanForClearDirection(true) && running) {
            if (!retryBlockedTurns() && running) {
                reportStop(reason6 == "COLLISION_RISK" ? "NO_CLEAR_DETOUR" : "POSSIBLY_STUCK_NO_EXIT")
            }
            
        }
        
        return
    }
    
    if (reason6 == "BYPASS_REBLOCKED" && bothRecentExitSidesFailed(bypassReplanContext)) {
        //  Both sides were checked recently in similar context: do not
        //  endlessly retry the same pair. Existing reverse gates/limit win.
        if (reverseAndRecheck() && running) {
            if (!scanForClearDirection(true) && running) {
                if (!retryBlockedTurns() && running) {
                    reportStop("NO_CLEAR_EXIT")
                }
                
            }
            
        }
        
        return
    }
    
    findExitOrStop(reason6 == "BYPASS_REBLOCKED")
}

//  Sonar-only heuristic: no encoder, current sensor or actual speed measurement.
//  Only moderate-range echoes during ordinary roaming are useful evidence.
function checkForPossibleStall() {
    
    let now7 = input.runningTime()
    if (sadRecheckPolicyActive() && now7 < sadStuckCooldownUntil) {
        resetStallWatch()
        return
    }
    
    let distance14 = currentDistance()
    //  Immediate sonar safety is still handled BEFORE this optional observer.
    if (!running || followEnabled || recovering || dockMode == 4 || remoteManual || startupPending || startupWarning || compassPreparing || compassTurnBusy || aiParking || stopReason != "FORWARD_REQUESTED_UNVERIFIED" || lastMotorLeft < 30 || lastMotorLeft != lastMotorRight || distance14 <= NAV_CLEAR_CM || distance14 > 90) {
        resetStallWatch()
        return
    }
    
    if (sonarSequence == stallWatchSequence) {
        return
    }
    
    if (stallWatchUpdatedAt >= 0 && now7 - stallWatchUpdatedAt > 250 || progressLastPower >= 0 && progressLastPower != lastMotorLeft) {
        resetStallWatch()
    }
    
    stallWatchSequence = sonarSequence
    stallWatchUpdatedAt = now7
    progressLastPower = lastMotorLeft
    if (progressRanges.length >= 40) {
        progressRanges.shift()
        progressTimes.shift()
    }
    
    progressRanges.push(distance14)
    progressTimes.push(sonarUpdatedAt)
    while (progressTimes.length > 0 && now7 - progressTimes[0] > 2000) {
        progressRanges.shift()
        progressTimes.shift()
    }
    let count = progressRanges.length
    let span = progressTimes[count - 1] - progressTimes[0]
    progressEvidenceAt = now7
    progressEvidenceCount = count
    progressEvidenceSpan = span
    progressEvidenceRate10 = span > 0 ? Math.round((count - 1) * 10000 / span) : 0
    progressEvidenceDelta10 = 0
    if (count < 12 || span < 1000) {
        stallWatchStartedAt = -1
        stallWatchSamples = 0
        return
    }
    
    let group = Math.idiv(count, 3)
    let firstSum = 0
    let lastSum = 0
    let smallest = progressRanges[0]
    let largest = progressRanges[0]
    for (let index = 0; index < count; index++) {
        smallest = Math.min(smallest, progressRanges[index])
        largest = Math.max(largest, progressRanges[index])
        if (index < group) {
            firstSum += progressRanges[index]
        }
        
        if (index >= count - group) {
            lastSum += progressRanges[index]
        }
        
    }
    let change = (lastSum - firstSum) / group
    progressEvidenceDelta10 = Math.round(change * 10)
    //  Broad/noisy windows abstain, unchanged sonar is never proof of a stall.
    if (Math.abs(change) > 3 || largest - smallest > 8) {
        stallWatchStartedAt = -1
        stallWatchSamples = 0
        return
    }
    
    if (stallWatchStartedAt < 0) {
        stallWatchStartedAt = now7
        stallWatchRange = distance14
        stallWatchSamples = 1
        return
    }
    
    stallWatchSamples += 1
    //  3.5s flat evidence AFTER initial >=1s trend window; not an emergency gate.
    if (now7 - stallWatchStartedAt >= 3500 && stallWatchSamples >= 35) {
        queueRoamingExitScan("POSSIBLY_STUCK")
        if (obstacleRecoveryRequested) {
            stallScanOnlyRequested = true
        }
        
    }
    
}

function queueGentleAvoidance() {
    
    let resumeFollow = followEnabled && !autonomousEnabled
    let now8 = input.runningTime()
    recentDetours = now8 - lastDetourAt <= 12000 ? recentDetours + 1 : 1
    lastDetourAt = now8
    //  Preserve the active-run state when reporting a repeated-route fault;
    //  reporting CHECKING_DETOUR first used to disarm the delayed escape.
    if (recentDetours >= 4) {
        reportStop("REPEATED_DETOUR_FAILURE")
        return
    }
    
    reportStop("CHECKING_DETOUR")
    detourResumeFollow = resumeFollow
    gentleAvoidRequested = true
    obstacleRecoveryRequested = true
    hazards = false
    dockMode = 4
}

function performGentleAvoidance() {
    
    let resumeFollow2 = detourResumeFollow
    if (scanForClearDirection(true) || running && retryBlockedTurns()) {
        if (resumeFollow2 && running) {
            followEnabled = true
            followTargetLocked = false
            followCruising = false
        }
        
        return
    }
    
    if (running) {
        reportStop("NO_CLEAR_DETOUR")
    }
    
}

function faultLetter(): string {
    if (stopReason == "NO_FORWARD_ECHO") {
        return "E"
    }
    
    if (closeLetterFault(stopReason) || stopReason == "C_SEARCH_NO_EXIT" || stopReason == "C_SEARCH_INTERRUPTED") {
        return "C"
    }
    
    if (stopReason == "RECOVERY_LIMIT" || stopReason == "RUN_LIMIT" || blockedRouteFault(stopReason) && escapeAttemptCount >= MAX_ESCAPE_ATTEMPTS) {
        return "L"
    }
    
    if (stopReason == "POSSIBLY_STUCK_NO_EXIT") {
        return "T"
    }
    
    return "R"
}

//  This is run by the shared sonar sampler, not a scrolling display task.
//  v2.26: sudden drops above 10cm no longer request early detours.
function checkForwardHazard(previous2: number, measured2: number) {
    
    //  Browser manual is operator-controlled; AUTO and legacy rules are unchanged.
    if (browserSession && remoteManual) {
        return
    }
    
    if ((running || remoteManual) && (lastMotorLeft != 0 || lastMotorRight != 0) && measured2 <= 0) {
        if (remoteManual) {
            if (browserSession) {
                remoteDriveStep()
            } else {
                remoteHalt("REMOTE_NO_ECHO")
            }
            
        } else {
            reportStop("NO_FORWARD_ECHO")
        }
        
        return
    }
    
    if ((running || remoteManual) && lastMotorLeft != lastMotorRight && measured2 > 0 && measured2 <= STOP_CM) {
        if (remoteManual) {
            remoteHalt("REMOTE_OBJECT_AHEAD")
        } else {
            reportStop("TURN_CLEARANCE")
        }
        
        return
    }
    
    if (!running || lastMotorLeft <= 0 || lastMotorRight <= 0) {
        return
    }
    
    if (measured2 <= 0) {
        if (followEnabled) {
            loseFollowTarget()
        } else {
            queueRoamingExitScan("NO_FORWARD_ECHO")
        }
        
    } else if (measured2 <= STOP_CM) {
        reportStop("OBJECT_AHEAD")
    }
    
}

//  Sample even while parked, so the screen is always live.
//  A pause after each sample keeps sonar pings at least 60 ms apart.
basic.forever(function on_forever4() {
    
    let previous3 = currentDistance()
    sonarDistance = tpbot_ultrasonic(SonarUnit.Centimeters, SONAR_MAX_CM)
    sonarUpdatedAt = input.runningTime()
    sonarSequence += 1
    checkForwardHazard(previous3, sonarDistance)
    if (remoteManual) {
        remoteDriveStep()
    }
    
    observeCollisionRisk()
    observeAdaptivePower()
    observeSadCruiseEvidence()
    checkForPossibleStall()
    applyFrontSpeedLimit()
    basic.pause(SONAR_INTERVAL_MS)
})
//  Default state screen. Double B selects the alternate rounded speed view.
//  v2.50: display-only requests. No motor, sound, flash or blocking animation calls.
function requestPipFace(kind: number, milliseconds: number) {
    
    pipFaceKind = kind
    pipFaceUntil = input.runningTime() + Math.min(1000, Math.max(0, milliseconds))
}

function renderPipFace(kind2: number) {
    let rows = [0, 10, 0, 14, 0]
    if (kind2 == 1) {
        rows = [0, 20, 0, 14, 0]
    } else if (kind2 == 2) {
        rows = [0, 5, 0, 14, 0]
    } else if (kind2 == 3) {
        rows = [0, 10, 0, 17, 14]
    } else if (kind2 == 4) {
        rows = [0, 10, 0, 14, 17]
    } else if (kind2 == 5) {
        rows = [0, 0, 10, 14, 0]
    } else if (kind2 == 6) {
        rows = [0, 27, 27, 0, 14]
    }
    
    basic.clearScreen()
    for (let faceY = 0; faceY < 5; faceY++) {
        for (let faceX = 0; faceX < 5; faceX++) {
            if (rows[faceY] & 1 << 4 - faceX) {
                led.plotBrightness(faceX, faceY, 255)
            }
            
        }
    }
}

function renderRouteEyes() {
    if (indicatingLeft) {
        renderPipFace(1)
    } else if (indicatingRight) {
        renderPipFace(2)
    } else if (input.runningTime() < pipFaceUntil && pipFaceKind == 4) {
        renderPipFace(4)
    } else if (personalityMode == "CALM") {
        renderPipFace(0)
    } else {
        //  Comparison of choices only: glances are NOT new wheel/sonar commands.
        renderPipFace(Math.idiv(input.runningTime(), 350) % 2 == 0 ? 1 : 2)
    }
    
}

function idleDecorationsAllowed() {
    //  Pure eligibility check: no motion, arming or automatic restart authority.
    return logoControlsAllowed() && !(browserSession || playModeActive || aiParking || hazards || browserArmRequested)
}

basic.forever(function on_forever5() {
    let secondsLeft: number;
    let requestedPower: number;
    let metresPerSecond: number;
    let wholeSpeed: number;
    
    if (compassPreparing) {
        //  Do not leave a stale happy/looking face visible during calibration.
        basic.showString("C", 0)
        basic.pause(50)
        return
    }
    
    if (startupWarning) {
        secondsLeft = Math.max(1, Math.ceil((startupEndsAt - input.runningTime()) / 1000))
        basic.showNumber(secondsLeft, 0)
    } else if (recovering) {
        basic.showArrow(ArrowNames.South, 0)
    } else if (closeSearchPending) {
        basic.showString("C", 0)
    } else if (showHazardWarning()) {
        if (Math.idiv(input.runningTime(), 800) % 2 == 0) {
            basic.showIcon(IconNames.No, 0)
        } else {
            basic.showString(faultLetter(), 0)
        }
        
    } else if (hazardEscapePending) {
        //  Keep the reason letter visible throughout the bounded retry wait.
        basic.showString(faultLetter(), 0)
    } else if (browserSignal == 1) {
        basic.showArrow(ArrowNames.West, 0)
    } else if (browserSignal == 2) {
        basic.showArrow(ArrowNames.East, 0)
    } else if (remoteManual) {
        basic.showString("M", 0)
    } else if (aiParking) {
        basic.showString("P", 0)
    } else if (dockMode == 4 || followSearchBusy) {
        renderRouteEyes()
    } else if (!running && input.runningTime() < personalityFeedbackUntil && input.runningTime() < pipFaceUntil) {
        renderPipFace(pipFaceKind)
    } else if (input.runningTime() < motorPowerDisplayUntil) {
        basic.showNumber(activeSpeedLevel(), 100)
    } else if (showMph) {
        requestedPower = running && lastMotorLeft > 0 && lastMotorLeft == lastMotorRight ? lastMotorLeft : 0
        metresPerSecond = CELL_CM / 100 / (FORWARD_MS / 1000) * requestedPower / CALIBRATION_SPEED
        wholeSpeed = Math.round(metresPerSecond * 2.23694)
        basic.showNumber(wholeSpeed, 0)
    } else if (playModeActive) {
        renderPlayPersonality()
    } else if (!running) {
        if (idleDecorationsAllowed() && !quietMode) {
            renderPlayPersonality()
        } else {
            basic.showIcon(IconNames.Square, 0)
        }
        
    } else if (followEnabled) {
        if (lastMotorLeft > 0 && lastMotorRight > 0) {
            basic.showString("F", 0)
        } else {
            basic.showIcon(IconNames.SmallDiamond, 0)
        }
        
    } else if (input.runningTime() < pipFaceUntil && !indicatingLeft && !indicatingRight && !reverseCommanded()) {
        renderPipFace(pipFaceKind)
    } else if (indicatingLeft) {
        basic.showArrow(ArrowNames.West, 0)
    } else if (indicatingRight) {
        basic.showArrow(ArrowNames.East, 0)
    } else {
        basic.showArrow(ArrowNames.North, 0)
    }
    
    basic.pause(50)
})
function tryTimedHazardEscape() {
    
    if (!hazardEscapePending || running || !hazards || hazardEscapeSince < 0 || input.runningTime() - hazardEscapeSince < ROUTE_RETRY_MS) {
        return
    }
    
    //  Consume this timer before waiting. A valid failed route may schedule
    //  the next try, but never beyond the twenty-burst episode limit.
    let closeObjectReverse = stopReason == "OBJECT_AHEAD" || stopReason == "CLOSE_OBJECT_RETRY" || stopReason == "REVERSE_TARGET_NOT_REACHED"
    hazardEscapePending = false
    let distance15 = currentDistance()
    if (distance15 <= 0) {
        reportStop("NO_FORWARD_ECHO")
        return
    }
    
    if (escapeAttemptCount >= MAX_ESCAPE_ATTEMPTS) {
        reportStop("RECOVERY_LIMIT")
        return
    }
    
    running = true
    hazards = false
    recovering = true
    dockMode = 4
    stopReason = "TIMED_HAZARD_ESCAPE"
    setWheels(0, 0)
    headlights()
    if (!waitWhileRunning(200)) {
        return
    }
    
    distance15 = currentDistance()
    if (distance15 <= 0) {
        reportStop("NO_FORWARD_ECHO")
        return
    }
    
    if (closeObjectReverse && distance15 <= STOP_CM) {
        rememberApproachContext(distance15)
        if (!running) {
            return
        }
        
        distance15 = currentDistance()
        if (distance15 <= 0) {
            reportStop("NO_FORWARD_ECHO")
            return
        }
        
    }
    
    //  No rear sensor: bounded burst, interruptible by stop/missing echo/target.
    beginEscapeAttempt()
    recoveryAttempts += 1
    totalRecoveries += 1
    hazardEscapeUsed = true
    setWheels(-REVERSE_SPEED, -REVERSE_SPEED)
    serial.writeLine("RECOVERY,REVERSE_COMMAND," + ("" + lastMotorLeft) + "," + ("" + lastMotorRight) + ",FRONT_CM," + ("" + currentDistance()) + ",TRIES," + ("" + escapeAttemptCount))
    let finished6 = waitForReverseClearance(REVERSE_MS)
    setWheels(0, 0)
    recovering = false
    if (!finished6 || !running) {
        return
    }
    
    let checked2 = stopAndCheck()
    if (!running) {
        return
    }
    
    if (checked2 <= 0) {
        reportStop("NO_FORWARD_ECHO")
        return
    }
    
    serial.writeLine("RECOVERY,RECHECK,FRONT_CM," + ("" + checked2) + ",TRIES," + ("" + escapeAttemptCount))
    if (checked2 < REVERSE_CLEAR_CM) {
        reportStop(escapeAttemptCount >= MAX_ESCAPE_ATTEMPTS ? "RECOVERY_LIMIT" : "REVERSE_TARGET_NOT_REACHED")
        return
    }
    
    if (checked2 <= PIVOT_STOP_CM) {
        reportStop("MORE_TURN_CLEARANCE_NEEDED")
        return
    }
    
    if (!scanForClearDirection(true) && running) {
        if (!retryBlockedTurns() && running) {
            reportStop("ESCAPE_FAILED")
        }
        
    }
    
    if (running) {
        detourCruiseUntil = input.runningTime() + 1000
        nextAutoWatchAt = input.runningTime() + 12000
    }
    
}

function autoResumeRoaming() {
    
    if (!running || !autonomousEnabled) {
        return
    }
    
    setWheels(0, 0)
    followEnabled = false
    followTargetLocked = false
    followCruising = false
    followLastRange = 0
    followSearchRequested = false
    followSearchBusy = false
    followSearchReference = 0
    indicatingLeft = false
    indicatingRight = false
    autoWatching = false
    autoCloseSince = -1
    clearCruiseSince = -1
    roamStepStartedAt = -1
    dockMode = 0
    nextAutoWatchAt = input.runningTime() + 12000
    stopReason = "AUTO_EXPLORING"
    queueBLE("AUTO,EXPLORE")
}

//  Parking is a commanded motor-off hold, NOT a mechanical wheel lock.
//  The controller chooses engagement at the emergency front boundary and may
//  release only this hold after fresh stable clearance and a stopped recheck.
//  v2.30: automatic parking hold removed; no callers.
function engageAIParking() {
    
}

//  v2.30: no automatic parking/resume behaviour
function aiParkingStep(): boolean {
    return false
}

function autonomousChoiceStep() {
    let distance16: number;
    
    if (!autonomousEnabled || !running || bypassActive || hazards || recovering || obstacleRecoveryRequested || dockMode == 4 || startupWarning) {
        return
    }
    
    //  S.A.D. does not periodically park to watch or silently select Follow.
    //  Live sonar/risk workers and checked obstacle recovery remain active.
    if (sadContinuous) {
        if (followEnabled) {
            autoResumeRoaming()
        }
        
        return
    }
    
    let now9 = input.runningTime()
    if (!followEnabled) {
        if (now9 >= nextAutoWatchAt) {
            setWheels(0, 0)
            followEnabled = true
            followTargetLocked = false
            followCruising = false
            followLastRange = 0
            followSearchRequested = false
            followSearchBusy = false
            autoWatching = true
            autoWatchDeadline = now9 + 3000
            autoLastTargetAt = now9
            autoCloseSince = -1
            stopReason = "AUTO_WATCHING"
            queueBLE("AUTO,WATCH")
        }
        
        return
    }
    
    if (followTargetLocked) {
        autoWatching = false
        autoLastTargetAt = now9
        distance16 = currentDistance()
        if (!followCruising && lastMotorLeft == 0 && lastMotorRight == 0 && distance16 > 0 && distance16 < FOLLOW_START_CM) {
            if (autoCloseSince < 0) {
                autoCloseSince = now9
            }
            
            if (now9 - autoCloseSince >= 8000) {
                autoResumeRoaming()
            }
            
        } else {
            autoCloseSince = -1
        }
        
        return
    }
    
    autoCloseSince = -1
    //  Let one bounded left/right search finish before leaving follow mode.
    if (followSearchRequested || followSearchBusy) {
        return
    }
    
    if (autoWatching && now9 >= autoWatchDeadline || !autoWatching && now9 - autoLastTargetAt >= 4000) {
        autoResumeRoaming()
    }
    
}

basic.forever(function on_forever6() {
    let initialScan: number[];
    //  Browser countdown is stationary and serviced by its own bounded worker.
    if (browserSession && !remoteManual) {
        basic.pause(20)
        return
    }
    
    if (playModeActive && !playBodyRequest) {
        setWheels(0, 0)
        basic.pause(30)
        return
    }
    
    
    
    if (remoteManual) {
        remoteDriveStep()
        basic.pause(20)
        return
    }
    
    if (aiParkingStep()) {
        basic.pause(30)
        return
    }
    
    if (processNeuralDrivingRequest()) {
        return
    }
    
    if (closeSearchPending && !running) {
        tryCloseLetterSearch()
        basic.pause(30)
        return
    }
    
    if (hazardEscapePending && !running && hazardEscapeSince >= 0 && input.runningTime() - hazardEscapeSince >= ROUTE_RETRY_MS) {
        tryTimedHazardEscape()
        return
    }
    
    if (obstacleRecoveryRequested) {
        handleObstacleRetry()
        return
    }
    
    if (startupPending) {
        //  Explicit A/app start arms this path; every start gets the countdown.
        startupPending = false
        startupWarning = true
        startupEndsAt = input.runningTime() + 5000
        stopReason = "STARTUP_COUNTDOWN"
        running = true
        setWheels(0, 0)
        //  No compass calibration or heading acquisition on startup.
        if (!waitWhileRunning(5000)) {
            startupWarning = false
            return
        }
        
        startupWarning = false
        startupScanning = true
        initialScan = scanPlace()
        startupScanning = false
        if (!running) {
            return
        }
        
        dockMode = 0
        if (initialScan.length != 4) {
            reportStop("STARTUP_SCAN_FAILED")
            return
        }
        
        //  An explicit successfully scanned start begins a new finite recovery budget.
        recoveryAttempts = 0
        totalRecoveries = 0
        escapeAttemptCount = 0
        hazardEscapeUsed = false
        recentExitFailures = 0
        lastExitTroubleAt = -30000
        clearCruiseSince = -1
        nextFollowAccelerationAt = 0
        hazards = false
        //  scanPlace approximately returns to its initial heading.
        clearMap()
        if (playBodyRequest) {
            runPlayGesture()
            return
        }
        
        if (manualStartRequested) {
            manualStartRequested = false
            remoteManual = true
            remoteNeedsRelease = true
            running = false
            stopReason = "REMOTE_READY"
            setWheels(0, 0)
            queueBLE("CONTROL,MANUAL,READY,RELEASE_WITH_DRIVE_S")
            return
        }
        
        followEnabled = followModeSelected
        nextAutoWatchAt = input.runningTime() + 12000
        autoWatching = false
        autoCloseSince = -1
        stopReason = "RUNNING"
        sadCruisePrime = autonomousEnabled && sadContinuous && !followModeSelected
    }
    
    autonomousChoiceStep()
    if (followEnabled) {
        followWatchStep()
        return
    }
    
    if (learnRequested) {
        learnRequested = false
        dockRequested = false
        startRequested = false
        comeRequested = false
        learnHome()
        return
    }
    
    if (dockRequested) {
        dockRequested = false
        startRequested = false
        comeRequested = false
        searchForHome()
        return
    }
    
    if (comeRequested) {
        comeRequested = false
        startRequested = false
        comeCloser()
        return
    }
    
    if (startRequested) {
        startRequested = false
        recoveryAttempts = 0
        totalRecoveries = 0
        hazardEscapePending = false
        hazardEscapeUsed = false
        escapeAttemptCount = 0
        recentExitFailures = 0
        lastExitTroubleAt = -30000
        clearCruiseSince = -1
        nextFollowAccelerationAt = 0
        hazards = false
        dockMode = 0
        clearMap()
        stopReason = "RUNNING"
        running = true
        followEnabled = followModeSelected
        sadCruisePrime = autonomousEnabled && sadContinuous && !followModeSelected
        nextAutoWatchAt = input.runningTime() + 12000
        autoWatching = false
        autoCloseSince = -1
        headlights()
    }
    
    autonomousChoiceStep()
    if (running && followEnabled) {
        followWatchStep()
        return
    }
    
    if (running) {
        roamCruiseStep()
    }
    
    basic.pause(30)
})
//  v2.50 original PLAY behaviour adapted to Pip's limited sensing.
function renderPlayPersonality() {
    let phasePlay: any;
    let nowPlay = input.runningTime()
    if (nowPlay < pipFaceUntil) {
        renderPipFace(pipFaceKind)
    } else if (nowPlay % 5000 < 120) {
        renderPipFace(5)
    } else if (personalityMode == "CALM") {
        renderPipFace(0)
    } else if (personalityMode == "PLAYFUL") {
        phasePlay = Math.idiv(nowPlay, 650) % 6
        if (phasePlay == 0 || phasePlay == 4) {
            renderPipFace(1)
        } else if (phasePlay == 2) {
            renderPipFace(2)
        } else if (phasePlay == 5) {
            renderPipFace(3)
        } else {
            renderPipFace(6)
        }
        
    } else {
        renderPipFace(Math.idiv(nowPlay, 900) % 2 == 0 ? 1 : 2)
    }
    
}

function playContextValid(epoch: number): boolean {
    return bleConnected && playModeActive && playBodyEnabled && playBodyRequest && playMotionAuthorised && running && controlEpoch == epoch && !remoteManual && !hazards && !hazardEscapePending && !obstacleRecoveryRequested && !startupPending && !startupWarning && !compassPreparing && !flashBusy
}

function playPulse(leftPlay: boolean, durationPlay: number, epochPlay: number): boolean {
    
    if (!playContextValid(epochPlay)) {
        return false
    }
    
    let distancePlay = currentDistance()
    if (distancePlay <= 0) {
        reportStop("NO_FORWARD_ECHO")
        return false
    }
    
    if (distancePlay < PLAY_CLEAR_CM) {
        reportStop("PLAY_CLEARANCE")
        return false
    }
    
    indicatingLeft = leftPlay
    indicatingRight = !leftPlay
    requestPipFace(leftPlay ? 1 : 2, 300)
    headlights()
    microsoftSteerWheels(leftPlay ? -200 : 200, PLAY_PULSE_POWER)
    let pulseEnds = input.runningTime() + durationPlay
    while (playContextValid(epochPlay) && input.runningTime() < pulseEnds) {
        distancePlay = currentDistance()
        if (distancePlay <= 0) {
            reportStop("NO_FORWARD_ECHO")
            return false
        }
        
        if (distancePlay < PLAY_CLEAR_CM) {
            reportStop("PLAY_CLEARANCE")
            return false
        }
        
        basic.pause(10)
    }
    setWheels(0, 0)
    indicatingLeft = false
    indicatingRight = false
    headlights()
    return playContextValid(epochPlay)
}

function runPlayGesture() {
    
    let gestureEpoch = controlEpoch
    //  Exactly one queued demo after the common five-second countdown + scan.
    if (!playModeActive || !playBodyEnabled || !playBodyRequest || !running) {
        return
    }
    
    stopReason = "PLAY_DEMO"
    playMotionAuthorised = true
    //  Timed pulses are uncalibrated commands, NOT measured angles/return-to-centre.
    let completedPlay = playPulse(true, 60, gestureEpoch)
    if (completedPlay) {
        completedPlay = playPulse(false, 120, gestureEpoch)
    }
    
    if (completedPlay) {
        completedPlay = playPulse(true, 60, gestureEpoch)
    }
    
    setWheels(0, 0)
    //  A cancellation or fault must retain its own state and reason.
    if (controlEpoch != gestureEpoch || !running || !playModeActive) {
        return
    }
    
    playMotionAuthorised = false
    playBodyRequest = false
    playBodyEnabled = false
    indicatingLeft = false
    indicatingRight = false
    running = false
    if (completedPlay) {
        stopReason = "PLAY_READY"
        requestPipFace(playNoReaction ? 4 : 3, 700)
        queueBLE("PLAY,DONE,BODY,OFF,MOTION,UNMEASURED")
    } else {
        //  Never leave an authorised/requested movement hanging after a refusal.
        reportStop("PLAY_CANCELLED")
    }
    
}

function handlePlayCommand(commandPlay: string): boolean {
    let playEntryEpoch: number;
    
    if (commandPlay == "PERSONALITY,CALM" || commandPlay == "PERSONALITY,CURIOUS" || commandPlay == "PERSONALITY,PLAYFUL") {
        personalityMode = commandPlay.substr(12)
        queueBLE("PERSONALITY," + personalityMode)
        return true
    }
    
    if (commandPlay == "APP,PLAY") {
        playEntryEpoch = controlEpoch
        bleStopAll()
        //  Do not re-arm a mode if a newer STOP/cancellation occurred while
        //  the existing stop/diagnostic path yielded.
        if (controlEpoch != playEntryEpoch + 1) {
            return true
        }
        
        autonomousEnabled = false
        sadContinuous = false
        followModeSelected = false
        playModeActive = true
        stopReason = "PLAY_READY"
        requestPipFace(6, 700)
        queueBLE("CONTROL,PLAY,BODY,OFF")
        return true
    }
    
    if (commandPlay == "PLAY,BODY,OFF") {
        bleStopAll()
        queueBLE("PLAY,STOPPED,BODY,OFF")
        return true
    }
    
    if (commandPlay == "PLAY,BODY,ON") {
        if (!playModeActive || running || startupPending || startupWarning || playBodyRequest) {
            queueBLE("PLAY,SELECT_PLAY_WHILE_STOPPED")
        } else {
            playBodyEnabled = true
            queueBLE("PLAY,BODY,ARMED,ONE_SHOT,SUPERVISED_CLEAR_AREA_REQUIRED")
        }
        
        return true
    }
    
    if (commandPlay == "PLAY,WIGGLE" || commandPlay == "PLAY,NO") {
        if (!playModeActive || !playBodyEnabled || running || startupPending || startupWarning || playBodyRequest || !bleConnected) {
            queueBLE("PLAY,DEMO_NOT_ARMED")
        } else {
            playNoReaction = commandPlay == "PLAY,NO"
            playBodyRequest = true
            startupPending = true
            queueBLE("PLAY,COUNTDOWN_THEN_SCAN,ONE_DEMO")
        }
        
        return true
    }
    
    if (commandPlay == "PLAY,HELLO" || commandPlay == "PLAY,SAD") {
        if (playModeActive && !running && !startupPending) {
            playTriggerCount += 1
            if (commandPlay == "PLAY,SAD") {
                requestPipFace(4, 700)
            } else {
                requestPipFace(playTriggerCount % 2 == 0 ? 3 : 6, 700)
            }
            
            queueBLE("PLAY,FACE_ONLY")
        } else {
            queueBLE("PLAY,SELECT_PLAY_WHILE_STOPPED")
        }
        
        return true
    }
    
    return false
}

//  Manual BLE driving is opt-in and holds motors only with a live heartbeat.
//  A timeout/safety stop requires release (DRIVE,S) before another press.
function remoteHalt(reason7: string, requireRelease: boolean = true) {
    
    remoteUnknownSince = -1
    remotePressurePercent = 100
    
    let diagnosticLeft2 = lastMotorLeft
    let diagnosticRight2 = lastMotorRight
    let diagnosticFront2 = currentDistance()
    remoteDirection = ""
    remoteBrakeUntil = -1
    remoteThrottleSince = -1
    remotePivotSince = -1
    remoteRampAt = -1000
    remoteDirectionSince = -1
    remoteNeedsRelease = requireRelease
    remoteApplying = false
    indicatingLeft = false
    indicatingRight = false
    setWheels(0, 0)
    stopReason = reason7
    queueBLE("REMOTE," + reason7)
    recordStopDiagnostic(reason7, diagnosticFront2, diagnosticLeft2, diagnosticRight2)
}

function applyRemotePair(left11: number, right4: number, immediate: boolean = false) {
    let step2: number;
    let browserCap: number;
    
    let now10 = input.runningTime()
    let oldLeft = Math.max(-100, Math.min(100, lastMotorLeft))
    let oldRight = Math.max(-100, Math.min(100, lastMotorRight))
    if (lastMotorLeft == -101) {
        oldLeft = 0
        oldRight = 0
    }
    
    if (!immediate) {
        step2 = now10 - remoteRampAt >= 60 ? (remoteBrakeUntil >= 0 ? 20 : 10) : 0
        left11 = oldLeft + Math.max(-step2, Math.min(step2, left11 - oldLeft))
        right4 = oldRight + Math.max(-step2, Math.min(step2, right4 - oldRight))
        if (step2 > 0) {
            remoteRampAt = now10
        }
        
    }
    
    //  Trigger reductions cap immediately after the ordinary upward ramp.
    if (browserSession) {
        browserCap = Math.idiv(Math.min(driveSpeed, remoteDirection == "F" ? 100 : (remoteDirection == "B" ? REMOTE_REVERSE_POWER : AVOID_TURN_SPEED)) * remotePressurePercent, 100)
        left11 = Math.max(-browserCap, Math.min(browserCap, left11))
        right4 = Math.max(-browserCap, Math.min(browserCap, right4))
    }
    
    //  Legacy distance reductions remain; browser manual uses the selected ceiling.
    let distance17 = currentDistance()
    let forwardCap = browserSession ? driveSpeed : Math.min(driveSpeed, roamingApproachPower(distance17))
    if (remoteDirection == "FL" || remoteDirection == "FR") {
        forwardCap = Math.min(forwardCap, 40)
    }
    
    if (left11 > 0) {
        left11 = Math.min(left11, forwardCap)
    }
    
    if (right4 > 0) {
        right4 = Math.min(right4, forwardCap)
    }
    
    remoteApplying = true
    setWheels(left11, right4)
    remoteApplying = false
}

function remoteCommand(direction4: string) {
    let ordinaryForwardRelease: any;
    
    if (!remoteManual || !bleConnected) {
        queueBLE("REMOTE,SELECT_MANUAL")
        return
    }
    
    if (direction4 == "S") {
        ordinaryForwardRelease = !remoteNeedsRelease && remoteDirection.charAt(0) == "F" && lastMotorLeft > 0 && lastMotorRight > 0 && currentDistance() > STOP_CM
        remoteNeedsRelease = false
        remoteDirection = ""
        remoteDirectionSince = -1
        remoteThrottleSince = -1
        remotePivotSince = -1
        if (ordinaryForwardRelease) {
            remoteBrakeUntil = input.runningTime() + 480
            remoteLastCommandAt = input.runningTime()
            remoteDriveStep()
        } else {
            remoteHalt("REMOTE_READY", false)
        }
        
        return
    }
    
    if (direction4 != "F" && direction4 != "FL" && direction4 != "FR" && direction4 != "B" && direction4 != "L" && direction4 != "R") {
        return
    }
    
    if (remoteNeedsRelease) {
        return
    }
    
    let now11 = input.runningTime()
    if ((remoteDirection != "" || remoteBrakeUntil >= 0) && now11 - remoteLastCommandAt >= REMOTE_TIMEOUT_MS) {
        remoteHalt("REMOTE_TIMEOUT")
        return
    }
    
    //  Forward steering changes must not refill the reverse/pivot timers.
    if (direction4 == "B") {
        if (remoteDirection != "B") {
            remoteThrottleSince = now11
        }
        
    } else {
        remoteThrottleSince = -1
    }
    
    if (direction4 == "L" || direction4 == "R") {
        if (remoteDirection != "L" && remoteDirection != "R") {
            remotePivotSince = now11
        }
        
    } else {
        remotePivotSince = -1
    }
    
    if (remoteDirection != direction4) {
        remoteDirectionSince = now11
    }
    
    remoteBrakeUntil = -1
    remoteDirection = direction4
    remoteLastCommandAt = now11
    remoteDriveStep()
}

function remoteDriveStep() {
    let pair: number[];
    let power4: number;
    let pair2: number[];
    
    if (!remoteManual) {
        return
    }
    
    let now12 = input.runningTime()
    if (remoteDirection == "" && remoteBrakeUntil < 0) {
        setWheels(0, 0)
        return
    }
    
    if (now12 - remoteLastCommandAt >= REMOTE_TIMEOUT_MS) {
        remoteHalt("REMOTE_TIMEOUT")
        return
    }
    
    if (browserSession && !browserManualDriveAllowed()) {
        remoteHalt("REMOTE_STALE_CONTROL")
        return
    }
    
    let distance18 = currentDistance()
    if (distance18 <= 0) {
        if (browserSession && input.runningTime() - sonarUpdatedAt <= 200 && remoteUnknownSince < 0 && !remoteNeedsRelease) {
            remoteUnknownSince = now12
        }
        
        if (!browserManualDriveAllowed()) {
            remoteHalt("REMOTE_NO_ECHO")
            return
        }
        
    }
    
    if (!browserSession && distance18 > 0 && distance18 <= STOP_CM) {
        remoteHalt("REMOTE_OBJECT_AHEAD")
        return
    }
    
    if (remoteBrakeUntil >= 0) {
        if (distance18 <= STOP_CM || now12 >= remoteBrakeUntil || lastMotorLeft <= 10 && lastMotorRight <= 10) {
            remoteHalt("REMOTE_READY", false)
            return
        }
        
        //  No new acceleration while coasting down from an ordinary release.
        applyRemotePair(Math.max(0, lastMotorLeft - 20), Math.max(0, lastMotorRight - 20))
        stopReason = "REMOTE_BRAKING"
        return
    }
    
    let left12 = 0
    let right5 = 0
    if (remoteDirection.charAt(0) == "F") {
        left12 = browserSession ? driveSpeed : Math.min(driveSpeed, roamingApproachPower(distance18))
        left12 = Math.idiv(left12 * remotePressurePercent, 100)
        right5 = left12
        if (remoteDirection.length == 2) {
            if (distance18 <= BYPASS_CONTINUE_CM) {
                remoteHalt("REMOTE_CURVE_CLEARANCE")
                return
            }
            
            left12 = Math.min(left12, 40)
            right5 = left12
            pair = microsoftSteeringPair(remoteDirection == "FL" ? -45 : 45, left12)
            left12 = pair[0]
            right5 = pair[1]
        }
        
    } else if (remoteDirection == "B") {
        if (!browserSession && now12 - remoteThrottleSince >= REMOTE_REVERSE_MS) {
            remoteHalt("REMOTE_REVERSE_LIMIT")
            return
        }
        
        left12 = -Math.idiv(Math.min(driveSpeed, REMOTE_REVERSE_POWER) * remotePressurePercent, 100)
        right5 = left12
    } else {
        if (!browserSession && distance18 > 0 && distance18 <= PIVOT_STOP_CM) {
            remoteHalt("REMOTE_TURN_CLEARANCE")
            return
        }
        
        if (!browserSession && now12 - remotePivotSince >= REMOTE_TURN_MS) {
            remoteHalt("REMOTE_TURN_LIMIT")
            return
        }
        
        power4 = Math.idiv(Math.min(driveSpeed, AVOID_TURN_SPEED) * remotePressurePercent, 100)
        pair2 = microsoftSteeringPair(remoteDirection == "L" ? -200 : 200, power4)
        left12 = pair2[0]
        right5 = pair2[1]
    }
    
    //  Trigger + stick curves retain F/B lease, caps and reverse policy.
    if (browserSession && (remoteDirection == "F" || remoteDirection == "B")) {
        pair = microsoftSteeringPair(remoteSteering, left12)
        left12 = pair[0]
        right5 = pair[1]
    }
    
    //  Stop at zero before changing a wheel's sign; no sudden reverse kick.
    if (left12 < 0 && lastMotorLeft > 0 || left12 > 0 && lastMotorLeft < 0 || right5 < 0 && lastMotorRight > 0 || right5 > 0 && lastMotorRight < 0) {
        applyRemotePair(0, 0, true)
    } else {
        applyRemotePair(left12, right5)
    }
    
    indicatingLeft = remoteDirection == "L" || remoteDirection == "FL"
    indicatingRight = remoteDirection == "R" || remoteDirection == "FR"
    stopReason = "REMOTE_" + remoteDirection
}

function handleAppCommand(command3: string): boolean {
    let manualEntryEpoch: number;
    let autoEntryEpoch: number;
    if (handlePlayCommand(command3)) {
        return true
    }
    
    
    
    if (command3 == "APP,MANUAL") {
        manualEntryEpoch = controlEpoch
        bleStopAll()
        if (controlEpoch != manualEntryEpoch + 1) {
            return true
        }
        
        manualStartRequested = true
        startupPending = true
        stopReason = "REMOTE_START_PENDING"
        queueBLE("CONTROL,MANUAL,COUNTDOWN_THEN_SCAN")
        return true
    }
    
    if (command3 == "APP,AUTO" || command3 == "APP,FOLLOW") {
        autoEntryEpoch = controlEpoch
        bleStopAll()
        if (controlEpoch != autoEntryEpoch + 1) {
            return true
        }
        
        autonomousEnabled = command3 == "APP,AUTO"
        sadContinuous = command3 == "APP,AUTO"
        followModeSelected = command3 == "APP,FOLLOW"
        startupPending = true
        queueBLE(autonomousEnabled ? "CONTROL,AUTO" : "CONTROL,FOLLOW")
        if (autonomousEnabled) {
            queueBLE("NAV,SAD_CONTINUOUS")
        }
        
        return true
    }
    
    if (command3.substr(0, 6) == "LEVEL,") {
        if (command3.length == 7 && command3.charAt(6) >= "1" && command3.charAt(6) <= "5") {
            selectSpeedLevel(parseFloat(command3.charAt(6)))
        } else {
            queueBLE("ERROR,LEVEL_1_TO_5")
        }
        
        return true
    }
    
    if (command3.substr(0, 6) == "DRIVE,") {
        if (command3.length == 7 || command3 == "DRIVE,FL" || command3 == "DRIVE,FR") {
            remoteCommand(command3.substr(6))
        }
        
        return true
    }
    
    return false
}

//  ---------- BLUETOOTH LOW ENERGY UART ----------
//  Queue, rather than transmit, from navigation/scan functions.
function queueBLE(line: string) {
    //  Compatibility call sites retained; no radio, no queue and no transmission.
    return
}

function bleStopAll() {
    
    browserAutoMode = false
    browserSignal = 0
    remoteUnknownSince = -1
    remotePressurePercent = 100
    
    browserSpeedRequested = 0
    browserSession = false
    browserArmRequested = false
    //  Physical A+B and every existing full-stop path also cancel queued work.
    while (eventDeferredCommands.length > 0) {
        eventDeferredCommands.shift()
    }
    
    manualStartRequested = false
    
    let diagnosticLeft3 = lastMotorLeft
    let diagnosticRight3 = lastMotorRight
    let diagnosticFront3 = currentDistance()
    compassChoiceAttempted = false
    compassTurnBusy = false
    //  Explicit user/mode stop starts a new run budget; navigation stops do not.
    resetSadRecheckState()
    remoteManual = false
    remoteBrakeUntil = -1
    remoteRampAt = -1000
    remoteThrottleSince = -1
    remotePivotSince = -1
    remoteDirection = ""
    remoteApplying = false
    remoteNeedsRelease = false
    aiParking = false
    aiParkClearSince = -1
    aiParkClearSamples = 0
    finishEscapeAttempt("CANCELLED")
    adaptiveForwardPower = 25
    adaptiveFailureUntil = 0
    adaptiveUncertainUntil = 0
    clearAdaptiveEvidence()
    lastCheckedExitRange = 0
    lastCheckedExitHeading = -1
    sensorExportActive = false
    obstacleRecoveryRequested = false
    startupPending = false
    startupWarning = false
    stopReason = "USER_STOP"
    startRequested = false
    comeRequested = false
    dockRequested = false
    learnRequested = false
    callArmed = false
    bPending = false
    dockMode = 0
    hazards = false
    stopExploring()
    led.stopAnimation()
    recordStopDiagnostic("USER_STOP", diagnosticFront3, diagnosticLeft3, diagnosticRight3)
}

//  BLE writes may block. Only this background task performs transmission.
//  A dropped or congested link can lose telemetry; it is not a safety sensor.
//  ---------- INTERNAL FLASH LOG / BOOT RESTORE ----------
function initialiseScanStorage() {
    let first3: number;
    let lines: string[];
    let row: number;
    let fields: string[];
    let sensorId: number;
    let id3: number;
    let timestamp: number;
    let distances: number[];
    let valid: boolean;
    let base7: number;
    
    datalogger.onLogFull(function on_log_full() {
        
        flashFull = true
        queueBLE("FLASH,FULL")
        serial.writeLine("FLASH FULL: existing scans kept; new scans are RAM/BLE only")
    })
    datalogger.includeTimestamp(FlashLogTimeStampFormat.None)
    datalogger.mirrorToSerial(false)
    let rowCount = datalogger.getNumberOfRows()
    if (rowCount == 0) {
        datalogger.setColumnTitles("pip_schema", "scan_id", "time_ms", "front_cm", "right_cm", "back_cm", "left_cm", "similar_scan_id", "sensor_data", "nn_data")
        flashReady = true
        return
    }
    
    //  Never erase somebody else's data or append to an unknown schema.
    let header = datalogger.getRows(0, 1).replace("﻿", "").trim()
    if (header != "pip_schema,scan_id,time_ms,front_cm,right_cm,back_cm,left_cm,similar_scan_id" && header != "pip_schema,scan_id,time_ms,front_cm,right_cm,back_cm,left_cm,similar_scan_id,sensor_data,nn_data") {
        flashReady = false
        serial.writeLine("FLASH: unknown log format preserved; scans remain in RAM")
        return
    }
    
    flashReady = true
    //  Read backwards in bounded-size blocks: sensor rows must not crowd
    //  scan records out of the 144-entry restored scan history.
    let restored : number[] = []
    let end = rowCount
    while (end > 1 && (restored.length < MAX_SAVED_SCANS * 6 || !settingsRestored)) {
        first3 = Math.max(1, end - 32)
        lines = _py.py_string_split(datalogger.getRows(first3, end - first3).trim(), "\n")
        row = lines.length - 1
        while (row >= 0 && (restored.length < MAX_SAVED_SCANS * 6 || !settingsRestored)) {
            fields = _py.py_string_split(lines[row].trim(), ",")
            if (!settingsRestored && fields.length >= 10 && fields[0] == "PIPCFG1") {
                restorePreferenceRow(fields[8])
            }
            
            if (fields.length >= 10 && fields[0] == "PIPS2") {
                sensorId = parseFloat(fields[1])
                if (sensorId > 0) {
                    nextSensorRecordId = Math.max(nextSensorRecordId, sensorId + 1)
                }
                
            }
            
            if (restored.length < MAX_SAVED_SCANS * 6 && fields.length >= 8 && fields[0] == "PIP1") {
                id3 = parseFloat(fields[1])
                timestamp = parseFloat(fields[2])
                distances = [parseFloat(fields[3]), parseFloat(fields[4]), parseFloat(fields[5]), parseFloat(fields[6])]
                valid = id3 > 0 && timestamp >= 0
                for (let d = 0; d < 4; d++) {
                    if (!(distances[d] >= 0 && distances[d] <= 500)) {
                        valid = false
                    }
                    
                }
                if (valid) {
                    restored.push(id3)
                    restored.push(timestamp)
                    for (let e = 0; e < 4; e++) {
                        restored.push(distances[e])
                    }
                    nextScanId = Math.max(nextScanId, id3 + 1)
                }
                
            }
            
            row -= 1
        }
        end = first3
    }
    let record2 = Math.idiv(restored.length, 6) - 1
    while (record2 >= 0) {
        base7 = nextScanSlot * 6
        for (let f = 0; f < 6; f++) {
            scanMemory[base7 + f] = restored[record2 * 6 + f]
        }
        nextScanSlot = (nextScanSlot + 1) % MAX_SAVED_SCANS
        savedScanCount = Math.min(MAX_SAVED_SCANS, savedScanCount + 1)
        record2 -= 1
    }
    serial.writeLine("RESTORED," + ("" + savedScanCount))
}

function neuralDrivingActive(): boolean {
    
    if (startupWarning || recovering || hazardEscapePending || showHazardWarning()) {
        return false
    }
    
    if (nnEscapeIndication && (obstacleRecoveryRequested || running && dockMode == 4)) {
        return true
    }
    
    if (bypassActive && running && !followEnabled && lastMotorLeft > 0 && lastMotorLeft == lastMotorRight) {
        return true
    }
    
    if (!running || followEnabled || hazards || lastMotorLeft <= 0 || lastMotorLeft != lastMotorRight) {
        return false
    }
    
    if (userSpeedControl) {
        return false
    }
    
    let distance19 = currentDistance()
    let normal = baseFrontPowerLimit(distance19)
    if (lastMotorLeft <= adaptiveForwardPower && adaptiveForwardPower < roamingApproachPower(distance19)) {
        return true
    }
    
    let stuckActive = neuralStuckConfirmed() && input.runningTime() < nnCautionUntil && lastMotorLeft <= nnCautionPower && nnCautionPower < normal
    let earlyActive = earlyRiskConfirmed() && input.runningTime() < earlyCautionUntil && lastMotorLeft <= earlyCautionPower && earlyCautionPower < normal
    let collisionActive = collisionRiskConfirmed() && input.runningTime() < collisionCautionUntil && lastMotorLeft <= collisionCautionPower && collisionCautionPower < normal
    return stuckActive || earlyActive || collisionActive
}

//  ---------- AUTONOMY EXPRESSIONS ----------
//  Local behaviour coordination, not a newly trained policy. Navigation and
//  physical/sensor STOP remain the only motor authority; this layer cannot arm,
//  restart, change speed, request a scan or trigger a body gesture.
function selectAutonomyMood(): string {
    if (!running || startupPending || startupWarning || startupScanning || compassPreparing || hazards || hazardEscapePending || obstacleRecoveryRequested || recovering) {
        return "CALM"
    }
    
    if (currentDistance() <= FOLLOW_START_CM || reverseCommanded()) {
        return "CALM"
    }
    
    if (followEnabled || indicatingLeft || indicatingRight || compassTurnBusy || dockMode == 4) {
        return "CURIOUS"
    }
    
    if (currentDistance() < 60 || recentExitFailures > 0 || escapeAttemptCount > 0) {
        return "CURIOUS"
    }
    
    //  Slow expression cycle during clear ordinary cruising, not a motor plan.
    let phaseMood = Math.idiv(Math.max(0, input.runningTime() - autonomyRunSince), 12000) % 3
    if (phaseMood == 1) {
        return "PLAYFUL"
    }
    
    if (phaseMood == 2) {
        return "CALM"
    }
    
    return "CURIOUS"
}

function updateAutonomyExpression() {
    
    if (!running || startupWarning || startupPending || startupScanning) {
        autonomyRunSince = -1
        autonomyFaceNextAt = 0
        if (!personalitySelectedByLogo) {
            personalityMode = "CALM"
        }
        
        return
    }
    
    if (autonomyRunSince < 0) {
        autonomyRunSince = input.runningTime()
    }
    
    if (!personalitySelectedByLogo) {
        personalityMode = selectAutonomyMood()
    }
    
    //  Faces never pre-empt stop/fault/countdown/calibration/turn/reverse screens.
    if (hazards || hazardEscapePending || obstacleRecoveryRequested || recovering || compassPreparing || compassTurnBusy || dockMode == 4 || followEnabled || indicatingLeft || indicatingRight || reverseCommanded() || currentDistance() <= FOLLOW_START_CM) {
        return
    }
    
    if (lastMotorLeft <= 0 || lastMotorRight <= 0) {
        return
    }
    
    if (input.runningTime() < autonomyFaceNextAt || input.runningTime() < pipFaceUntil) {
        return
    }
    
    autonomyFaceNextAt = input.runningTime() + 4000
    requestPipFace(personalityMode == "PLAYFUL" ? 6 : (personalityMode == "CALM" ? 0 : 3), 650)
}

basic.forever(function on_forever9() {
    updateAutonomyExpression()
    basic.pause(120)
})
//  Network sensing/inference runs in a separate yielding task; navigation validates queued requests.
function nnUnit(value: number): number {
    return Math.max(0, Math.min(1, value))
}

function neuralStuckConfirmed(): boolean {
    return false
}

//  Legacy interlock compatibility; no model.
function clearEarlyRisk() {
    
    earlyRiskWindows = 0
    earlyRiskSince = -1
    earlyRiskUpdatedAt = -1
    earlyRiskRange = 0
    earlyClosingRate = 0
    earlyTimeToPathMs = 0
    earlyCautionUntil = 0
    earlyScanRequested = false
}

function earlyRiskConfirmed() {
    let now13 = input.runningTime()
    return earlyRiskWindows >= 2 && earlyRiskSince >= 0 && earlyRiskUpdatedAt >= 0 && now13 - earlyRiskUpdatedAt <= 1800 && earlyClosingRate >= 2 && earlyTimeToPathMs >= 2000 && earlyTimeToPathMs <= 12000
}

//  v2.26: no pre-10cm closing-trend avoidance.
function considerEarlyRisk(first4: number, last4: number, spanMs: number, validFraction: number, forwardFraction: number) {
    clearEarlyRisk()
}

function processNeuralDrivingRequest(): boolean {
    
    if (bypassActive && !continuousSadRouteActive()) {
        nnScanRequested = false
        earlyScanRequested = false
        collisionScanRequested = false
        return false
    }
    
    if (!nnScanRequested && !earlyScanRequested && !collisionScanRequested) {
        return false
    }
    
    let collisionRequest = collisionScanRequested
    collisionScanRequested = false
    let stuckRequest = nnScanRequested
    let earlyRequest = earlyScanRequested
    nnScanRequested = false
    earlyScanRequested = false
    let now14 = input.runningTime()
    let distance20 = currentDistance()
    if (!running || followEnabled || followModeSelected || hazards || recovering || dockMode == 4 || obstacleRecoveryRequested || startupWarning || startupPending || distance20 <= (collisionRequest ? PIVOT_STOP_CM : NAV_CLEAR_CM) || lastMotorLeft < (collisionRequest ? 20 : 30) || lastMotorLeft != lastMotorRight) {
        return false
    }
    
    let stuckValid = stuckRequest && !(sadRecheckPolicyActive() && now14 < sadStuckCooldownUntil) && neuralStuckConfirmed() && now14 - nnEvidenceUpdatedAt <= 1200 && distance20 <= 90 && Math.abs(distance20 - nnEvidenceRange) <= 3
    let earlyValid = earlyRequest && earlyRiskConfirmed() && earlyRiskWindows >= 3 && now14 - earlyRiskSince >= 1800 && now14 - earlyRiskUpdatedAt <= 1200 && distance20 <= 180 && Math.abs(distance20 - earlyRiskRange) <= 8
    let collisionValid = collisionRequest && collisionRiskConfirmed() && distance20 > COLLISION_CHECK_CM && distance20 <= 160 && Math.abs(distance20 - collisionEvidenceRange) <= 12
    if (!stuckValid && !earlyValid && !collisionValid) {
        return false
    }
    
    //  Request a stopped, checked direction only. Existing navigation retains
    //  all safety/retry limits; no new reversing permission is introduced.
    queueRoamingExitScan(collisionValid ? "COLLISION_RISK" : (stuckValid ? "POSSIBLY_STUCK" : "EARLY_PATH_RISK"))
    if (obstacleRecoveryRequested) {
        stallScanOnlyRequested = true
        nnEscapeIndication = true
        earlyRiskCooldownUntil = now14 + 10000
        collisionCooldownUntil = now14 + 10000
        serial.writeLine(collisionValid ? "AICTRL,COLLISION_CHECK_REQUEST" : (stuckValid ? "NNCTRL,CHECKED_SCAN_REQUEST" : "NNCTRL,EARLY_CHECK_REQUEST"))
    }
    
    return true
}

function observeNeuralSensors() {
    let features: number[];
    let line2: string;
    
    let now15 = input.runningTime()
    //  Read-only desktop monitoring can discover firmware even when USB was
    //  attached after boot. No USB driving command receiver is introduced.
    if (now15 - lastUsbIdentityAt >= 5000) {
        serial.writeLine("AI," + AI_NAME + ",VERSION," + AI_VERSION)
        lastUsbIdentityAt = now15
    }
    
    let x2 = input.acceleration(Dimension.X)
    let y2 = input.acceleration(Dimension.Y)
    let z = input.acceleration(Dimension.Z)
    let distance21 = currentDistance()
    let forward = running && lastMotorLeft > 0 && lastMotorRight > 0 && lastMotorLeft == lastMotorRight
    if (nnWindowAt < 0) {
        nnWindowAt = now15
    }
    
    nnSamples += 1
    if (forward) {
        nnForwardSamples += 1
        nnPowerSum += lastMotorLeft / 100
    }
    
    if (distance21 > 0) {
        if (nnValidSamples == 0) {
            nnFirstRange = distance21
        }
        
        nnValidSamples += 1
        nnLastRange = distance21
        nnRangeSum += distance21
    }
    
    if (nnPreviousAccelValid) {
        nnVariationSum += Math.abs(x2 - nnPreviousX) + Math.abs(y2 - nnPreviousY) + Math.abs(z - nnPreviousZ)
    }
    
    nnPreviousX = x2
    nnPreviousY = y2
    nnPreviousZ = z
    nnPreviousAccelValid = true
    nnTiltSum += Math.abs(x2) + Math.abs(y2)
    //  Requested motor powers are NOT measured wheel speeds.
    serial.writeLine("SENSORRAW," + ("" + now15) + "," + ("" + x2) + "," + ("" + y2) + "," + ("" + z) + "," + ("" + distance21) + "," + ("" + lastMotorLeft) + "," + ("" + lastMotorRight) + "," + ("" + (running ? 1 : 0)) + "," + ("" + (followEnabled ? 1 : 0)) + "," + stopReason)
    if (nnSamples >= 10 && now15 - nnWindowAt >= 900) {
        features = [nnUnit(nnPowerSum / nnSamples), nnUnit(Math.abs(nnLastRange - nnFirstRange) / 20), nnUnit(nnVariationSum / Math.max(1, nnSamples - 1) / 600), nnUnit(nnTiltSum / nnSamples / 1500), nnValidSamples / nnSamples, nnUnit(nnRangeSum / Math.max(1, nnValidSamples) / 180), nnForwardSamples / nnSamples]
        //  The proposal gate cannot change trim, increase speed or reverse.
        nnScore = 0
        //  Legacy sensor CSV compatibility only; not a model score
        considerEarlyRisk(nnFirstRange, nnLastRange, now15 - nnWindowAt, nnValidSamples / nnSamples, nnForwardSamples / nnSamples)
        line2 = "FEATUREWIN," + ("" + now15)
        for (let s = 0; s < 7; s++) {
            line2 += "," + ("" + Math.round(features[s] * 1000))
        }
        line2 += "," + ("" + Math.round(nnScore * 1000)) + "," + ("" + (running ? 1 : 0)) + "," + stopReason
        if (nnRecentWindows.length >= 60) {
            nnRecentWindows.shift()
        }
        
        nnRecentWindows.push(line2)
        serial.writeLine(line2)
        if (running) {
            queueInternalSensorRecord(x2, y2, z, distance21, features)
        }
        
        nnWindowAt = -1
        nnSamples = 0
        nnForwardSamples = 0
        nnPowerSum = 0
        nnValidSamples = 0
        nnFirstRange = 0
        nnLastRange = 0
        nnRangeSum = 0
        nnVariationSum = 0
        nnTiltSum = 0
        nnPreviousAccelValid = false
    }
    
}

serial.setBaudRate(115200)
serial.writeLine("AI," + AI_NAME + ",VERSION," + AI_VERSION)
basic.forever(function on_forever10() {
    observeNeuralSensors()
    basic.pause(100)
})
function queueInternalSensorRecord(x3: number, y3: number, z2: number, distance22: number, features2: number[]) {
    
    if (!flashReady || flashFull || features2.length != 7) {
        return
    }
    
    let id4 = nextSensorRecordId
    nextSensorRecordId += 1
    let sensor = "" + ("" + x3) + ":" + ("" + y3) + ":" + ("" + z2) + ":" + ("" + ambientLightLevel) + ":" + ("" + lastMotorLeft) + ":" + ("" + lastMotorRight) + ":" + ("" + (running ? 1 : 0)) + ":" + ("" + (followEnabled ? 1 : 0)) + ":" + stopReason
    let neural = "" + ("" + Math.round(nnScore * 1000))
    for (let t = 0; t < 7; t++) {
        neural += ":" + ("" + Math.round(features2[t] * 1000))
    }
    let row2 = "" + ("" + id4) + "," + ("" + input.runningTime()) + "," + ("" + distance22) + "," + sensor + "," + neural
    if (pendingSensorRows.length >= 60) {
        pendingSensorRows.shift()
        droppedSensorRows += 1
    }
    
    pendingSensorRows.push(row2)
}

//  Shared ten-column encoder only; callers retain their parked/busy interlocks.
//  Equivalent log schema/values, factored to preserve scarce native code space.
//  Eligibility shared only by the existing sensor and escape flash writers.
function eventFlashAllowed() {
    return !flashBusy && flashReady && !flashFull && !running && !closeSearchPending && !startRequested && !obstacleRecoveryRequested && !hazardEscapePending && !startupPending && !startupWarning && lastMotorLeft == 0 && lastMotorRight == 0
}

function logInternalEvent(schema: string, recordId: number, timeMs: number, frontCm: number, sensorData: string, nnData: string) {
    datalogger.log(datalogger.createCV("pip_schema", schema), datalogger.createCV("scan_id", recordId), datalogger.createCV("time_ms", timeMs), datalogger.createCV("front_cm", frontCm), datalogger.createCV("right_cm", ""), datalogger.createCV("back_cm", ""), datalogger.createCV("left_cm", ""), datalogger.createCV("similar_scan_id", ""), datalogger.createCV("sensor_data", sensorData), datalogger.createCV("nn_data", nnData))
}

function flushOneParkedSensor() {
    
    if (!eventFlashAllowed() || pendingSensorRows.length == 0) {
        return
    }
    
    let fields2 = _py.py_string_split(pendingSensorRows[0], ",")
    if (fields2.length != 5) {
        pendingSensorRows.shift()
        return
    }
    
    flashBusy = true
    logInternalEvent("PIPS2", datalogger.getNumberOfRows(), parseFloat(fields2[1]), parseFloat(fields2[2]), fields2[3], fields2[4])
    flashBusy = false
    if (!flashFull) {
        pendingSensorRows.shift()
    }
    
}

function internalSensorCsv(fields3: string[]): string {
    if (fields3.length < 10 || fields3[0] != "PIPS2") {
        return ""
    }
    
    let sensor2 = _py.py_string_split(fields3[8], ":")
    let neural2 = _py.py_string_split(fields3[9], ":")
    if (sensor2.length != 9 || neural2.length != 8) {
        return ""
    }
    
    return "SENSOR," + fields3[1] + "," + fields3[2] + "," + sensor2[0] + "," + sensor2[1] + "," + sensor2[2] + "," + fields3[3] + "," + sensor2[3] + "," + sensor2[4] + "," + sensor2[5] + "," + neural2[0] + "," + sensor2[6] + "," + sensor2[7] + "," + sensor2[8] + "," + neural2.slice(1).join(",")
}

//  ---------- DEFERRED FLASH WRITER ----------
function flushOneParkedScan() {
    
    if (flashBusy || !flashReady || flashFull || pendingFlashRows.length == 0 || closeSearchPending || closeSearchBusy || lastMotorLeft != 0 || lastMotorRight != 0) {
        return
    }
    
    let fields5 = _py.py_string_split(pendingFlashRows[0], ",")
    if (fields5.length != 7) {
        pendingFlashRows.shift()
        return
    }
    
    flashBusy = true
    datalogger.log(datalogger.createCV("pip_schema", "PIP1"), datalogger.createCV("scan_id", parseFloat(fields5[0])), datalogger.createCV("time_ms", parseFloat(fields5[1])), datalogger.createCV("front_cm", parseFloat(fields5[2])), datalogger.createCV("right_cm", parseFloat(fields5[3])), datalogger.createCV("back_cm", parseFloat(fields5[4])), datalogger.createCV("left_cm", parseFloat(fields5[5])), datalogger.createCV("similar_scan_id", parseFloat(fields5[6])))
    flashBusy = false
    if (!flashFull) {
        pendingFlashRows.shift()
    }
    
}

basic.forever(function on_forever11() {
    flushPreferences()
    flushOneParkedEscape()
    flushOneParkedScan()
    flushOneParkedSensor()
    basic.pause(20)
})
//  Escape audit records share the existing ten-column flash format. They are
//  queued, never written during motion, retry waits or startup. No auto erase.
function queueEscapeEvent(event: string, side2: string) {
    
    let row3 = "" + ("" + nextEscapeEventId) + "," + ("" + input.runningTime()) + "," + ("" + currentDistance()) + "," + event + ":" + ("" + escapeAttemptCount) + ":" + side2
    nextEscapeEventId += 1
    if (pendingEscapeRows.length >= 120) {
        pendingEscapeRows.shift()
        droppedEscapeRows += 1
    }
    
    pendingEscapeRows.push(row3)
}

function beginEscapeAttempt() {
    
    finishEscapeAttempt("FAILED")
    escapeAttemptCount += 1
    escapeAttemptActive = true
    queueEscapeEvent("START", "NONE")
}

function finishEscapeAttempt(event2: string) {
    
    if (!escapeAttemptActive) {
        return
    }
    
    queueEscapeEvent(event2, "NONE")
    escapeAttemptActive = false
}

function flushOneParkedEscape() {
    
    if (!eventFlashAllowed() || pendingEscapeRows.length == 0) {
        return
    }
    
    let fields6 = _py.py_string_split(pendingEscapeRows[0], ",")
    if (fields6.length != 4) {
        pendingEscapeRows.shift()
        return
    }
    
    flashBusy = true
    logInternalEvent("PIPE1", parseFloat(fields6[0]), parseFloat(fields6[1]), parseFloat(fields6[2]), fields6[3], "" + ("" + droppedEscapeRows))
    flashBusy = false
    if (!flashFull) {
        pendingEscapeRows.shift()
    }
    
}

//  Collision-risk assistance is a bounded sonar heuristic, not a trained
//  collision detector. Ordinary 90/60cm avoidance and emergency stops remain.
function clearCollisionRisk() {
    
    collisionAnchorAt = -1
    collisionAnchorRange = 0
    collisionSampleAt = -1
    collisionWindows = 0
    collisionEvidenceAt = -1
    collisionEvidenceRange = 0
    collisionTimeToAvoidMs = 0
    collisionScanRequested = false
    collisionCautionUntil = 0
}

function collisionRiskConfirmed() {
    let now16 = input.runningTime()
    return collisionWindows >= 2 && collisionEvidenceAt >= 0 && now16 - collisionEvidenceAt <= 800 && collisionTimeToAvoidMs > 0 && collisionTimeToAvoidMs <= 2500
}

//  v2.26: no pre-10cm collision forecast avoidance.
function observeCollisionRisk() {
    clearCollisionRisk()
}

//  C recovery is a bounded checked rotation, NEVER blind continuous spinning.
//  No turn is authorised until fresh front readings show >20cm clearance.
//  Side/rear clearance is unknown; A/A+B cancel and any unsafe reading stops.
function tryCloseLetterSearch() {
    
    if (!closeSearchPending || running || closeSearchSince < 0) {
        return
    }
    
    let now17 = input.runningTime()
    let live2 = currentDistance()
    if (live2 <= 0) {
        closeSearchPending = false
        reportStop("NO_FORWARD_ECHO")
        return
    }
    
    //  v2.22: do not wait forever when pivoting is unsafe. Escalate to
    //  the bounded reverse escape after 8s (still no pivot at <=20cm).
    //  running=true is set so reportStop arms the hazard-escape reverse.
    if (live2 <= PIVOT_STOP_CM && now17 - closeSearchSince > 8000) {
        closeSearchPending = false
        running = true
        hazards = false
        dockMode = 4
        reportStop("MORE_TURN_CLEARANCE_NEEDED")
        return
    }
    
    if (live2 <= PIVOT_STOP_CM) {
        closeClearSince = -1
        return
    }
    
    if (closeClearSince < 0) {
        closeClearSince = now17
    }
    
    if (now17 - closeSearchSince < ROUTE_RETRY_MS || now17 - closeClearSince < 300) {
        return
    }
    
    closeSearchPending = false
    closeSearchBusy = true
    running = true
    hazards = false
    dockMode = 4
    stopReason = "C_CHECKING_FOR_EXIT"
    setWheels(0, 0)
    let ahead5 = stopAndCheck()
    if (!running) {
        closeSearchBusy = false
        return
    }
    
    if (ahead5 <= 0) {
        reportStop("NO_FORWARD_ECHO")
        return
    }
    
    if (ahead5 <= PIVOT_STOP_CM) {
        reportStop("C_SEARCH_INTERRUPTED")
        return
    }
    
    let contextRange3 = ahead5
    scanContextHeading = scanEntryHeading()
    if (bothFailedDirectionsCooling(ahead5, scanContextHeading)) {
        closeSearchBusy = false
        reportStop("ESCAPE_BOTH_DIRECTIONS_COOLING")
        return
    }
    
    let left13 = preferredExitLeft(ahead5)
    //  Follow one direction, stopping for sonar after each small slow pivot.
    //  At most eight steps, not an unbounded spin or a measured full circle.
    let step3 = 0
    while (step3 <= MAX_C_SEARCH_TURNS && running) {
        if (ahead5 > requiredExitClearance()) {
            if (step3 > 0) {
                rememberCheckedExit(contextRange3, left13)
            }
            
            closeSearchBusy = false
            resumeAfterExitScan(ahead5)
            detourCruiseUntil = input.runningTime() + 1000
            nextAutoWatchAt = input.runningTime() + 12000
            return
        }
        
        if (step3 == MAX_C_SEARCH_TURNS) {
            break
        }
        
        if (!checkedEscapePivot(left13)) {
            closeSearchBusy = false
            return
        }
        
        ahead5 = stopAndCheck()
        if (!running) {
            closeSearchBusy = false
            return
        }
        
        if (ahead5 <= 0) {
            reportStop("NO_FORWARD_ECHO")
            return
        }
        
        if (ahead5 <= PIVOT_STOP_CM) {
            reportStop("C_SEARCH_INTERRUPTED")
            return
        }
        
        step3 += 1
    }
    if (running) {
        rememberExitChoice(contextRange3, left13, false)
        reportStop("C_SEARCH_NO_EXIT")
    }
    
    closeSearchBusy = false
}

//  Local outcome-based choice, not a new trained neural steering network.
function latestDirectionalOutcome(range6: number, left14: boolean): number {
    let at: number;
    let age2: number;
    let value2: number;
    let storedHeading2: number;
    let headingOk: any;
    if (!(range6 > PIVOT_STOP_CM && range6 <= 180)) {
        return -1
    }
    
    let newestAt = -1
    let outcome2 = -1
    let now18 = input.runningTime()
    let queryHeading2 = compassTurnBusy ? compassStartHeading : scanContextHeading
    let base8 = 0
    while (base8 < exitChoiceMemory.length) {
        at = exitChoiceMemory[base8 + 3]
        age2 = now18 - at
        value2 = exitChoiceMemory[base8 + 2]
        storedHeading2 = exitChoiceMemory[base8 + 4]
        headingOk = queryHeading2 < 0 || storedHeading2 < 0 || Math.abs(compassDelta(storedHeading2, queryHeading2)) <= 35
        if (headingOk && age2 >= 0 && age2 <= 15000 && at >= newestAt && Math.abs(exitChoiceMemory[base8] - range6) <= 10 && exitChoiceMemory[base8 + 1] == 1 == left14 && (value2 == 0 || value2 == 1)) {
            newestAt = at
            outcome2 = value2
        }
        
        base8 += 5
    }
    return outcome2
}

function bothRecentExitSidesFailed(range7: number) {
    return latestDirectionalOutcome(range7, true) == 0 && latestDirectionalOutcome(range7, false) == 0
}

//  v2.26: no 75/85/90cm escalation. Clear means strictly >10cm.
function requiredExitClearance(): number {
    return 10
}

//  Short open-loop travel segments with front sonar throughout, NOT contour
//  tracking or measured travel distance. No side/rear clearance is available.
function runBypassStep() {
    let confirmed2: number;
    let live3: number;
    let lower: number;
    
    if (!bypassActive || !running || followEnabled) {
        return
    }
    
    if (continuousSadRouteActive()) {
        runContinuousSadRoute()
        return
    }
    
    dockMode = 4
    stopReason = "BYPASS_CHECK"
    setWheels(0, 0)
    let ahead6 = stopAndCheck()
    if (!running) {
        return
    }
    
    if (ahead6 <= 0) {
        queueRoamingExitScan("NO_FORWARD_ECHO")
        return
    }
    
    if (ahead6 <= STOP_CM) {
        reportStop("OBJECT_AHEAD")
        return
    }
    
    //  Entry and continuation have different thresholds. Do not discard a
    //  route after every small drop from its original 75/85/90cm reading.
    let keepClear = bypassSteps > 0 ? BYPASS_CONTINUE_CM : requiredExitClearance()
    if (ahead6 <= BYPASS_CONTINUE_CM || ahead6 <= keepClear) {
        queueRoamingExitScan("BYPASS_REBLOCKED")
        return
    }
    
    if (wideExitCanCruise(ahead6)) {
        //  No repeated timed motor bursts in freshly checked wide-open space.
        //  Keep any short fixed detour cap; normal cruise ramps from current power.
        bypassActive = false
        dockMode = 0
        clearCruiseSince = -1
        sadCruisePrime = false
        stopReason = "OPEN_EXIT_CONTINUOUS"
        roamCruiseStep()
        return
    }
    
    if (bypassSteps >= MAX_BYPASS_STEPS || input.runningTime() - bypassStartedAt >= 8000) {
        bypassActive = false
        dockMode = 0
        clearCruiseSince = -1
        stopReason = "BYPASS_SEGMENT_FINISHED"
        return
    }
    
    if (requiredExitClearance() > BYPASS_CLEAR_CM && bypassSteps == 0) {
        //  A recently unreliable opening needs another stopped confirmation.
        confirmed2 = stopAndCheck()
        if (!running) {
            return
        }
        
        if (confirmed2 <= 0) {
            queueRoamingExitScan("NO_FORWARD_ECHO")
            return
        }
        
        if (confirmed2 <= STOP_CM) {
            reportStop("OBJECT_AHEAD")
            return
        }
        
        if (confirmed2 <= requiredExitClearance()) {
            queueRoamingExitScan("BYPASS_REBLOCKED")
            return
        }
        
        ahead6 = confirmed2
    }
    
    let power5 = adaptiveRequestedPower(ahead6)
    if (power5 <= 0) {
        reportStop("OBJECT_AHEAD")
        return
    }
    
    dockMode = 0
    let cautious = requiredExitClearance() > BYPASS_CLEAR_CM
    stopReason = cautious ? "BYPASS_STEP_CAUTIOUS" : "BYPASS_STEP"
    bypassMoveIssued = true
    setWheels(power5, power5)
    //  Compensate the timed command envelope at higher powers. This does
    //  NOT measure distance or guarantee the old travel distance.
    let stepMs = Math.max(80, Math.round((cautious ? 200 : BYPASS_STEP_MS) * BYPASS_POWER / Math.max(BYPASS_POWER, power5)))
    let until = input.runningTime() + stepMs
    while (running && bypassActive && input.runningTime() < until) {
        live3 = currentDistance()
        if (live3 <= 0) {
            queueRoamingExitScan("NO_FORWARD_ECHO")
            return
        }
        
        if (live3 <= STOP_CM) {
            reportStop("OBJECT_AHEAD")
            return
        }
        
        if (live3 <= BYPASS_CONTINUE_CM) {
            queueRoamingExitScan("BYPASS_REBLOCKED")
            return
        }
        
        //  Reductions (including a lower B setting) apply inside the burst.
        lower = adaptiveRequestedPower(live3)
        if (lower < lastMotorLeft) {
            setWheels(lower, lower)
        }
        
        basic.pause(CONTROL_TICK_MS)
    }
    setWheels(0, 0)
    if (!running || !bypassActive) {
        return
    }
    
    bypassSteps += 1
    dockMode = 4
    stopReason = "BYPASS_CHECK"
    rememberScan([currentDistance(), 0, 0, 0])
}

function clearAdaptiveEvidence() {
    
    adaptiveMovingMs = 0
    adaptiveSamples = 0
    adaptiveAnchorRange = -1
    adaptiveEvidenceSince = -1
    adaptiveLastTick = -1
    adaptiveLastDriveAt = -1
    adaptiveLastRange = -1
}

function adaptivePowerCeiling(distance23: number): number {
    if (userSpeedControl) {
        return roamingApproachPower(distance23)
    }
    
    let cap2 = roamingApproachPower(distance23)
    if (distance23 > ROAM_SLOW_CM && distance23 <= 120) {
        cap2 = Math.min(cap2, 50)
    } else if (distance23 > 120 && distance23 <= 160) {
        cap2 = Math.min(cap2, 70)
    }
    
    if (requiredExitClearance() > BYPASS_CLEAR_CM || input.runningTime() < adaptiveFailureUntil || input.runningTime() < adaptiveUncertainUntil) {
        cap2 = Math.min(cap2, 25)
    }
    
    return Math.max(0, Math.min(driveSpeed, cap2))
}

function adaptiveRequestedPower(distance24: number): number {
    if (userSpeedControl) {
        return roamingApproachPower(distance24)
    }
    
    return Math.max(0, Math.min(driveSpeed, Math.min(adaptiveForwardPower, adaptivePowerCeiling(distance24))))
}

//  Sampled by the shared sonar task, never by a second ping source. Motor
//  commands are not wheel motion. Evidence merely permits a bounded ramp.
function observeAdaptivePower() {
    
    if (userSpeedControl) {
        adaptiveForwardPower = driveSpeed
        clearAdaptiveEvidence()
        return
    }
    
    let now19 = input.runningTime()
    let range8 = currentDistance()
    if (range8 <= 0) {
        if (running && !followEnabled && lastMotorLeft > 0 && lastMotorLeft == lastMotorRight) {
            adaptiveForwardPower = Math.min(adaptiveForwardPower, 20)
            adaptiveUncertainUntil = now19 + 1000
        }
        
        clearAdaptiveEvidence()
        return
    }
    
    let moving = running && !followEnabled && !followModeSelected && !hazards && !recovering && !startupWarning && !startupPending && dockMode != 4 && lastMotorLeft > 0 && lastMotorLeft == lastMotorRight
    if (!moving) {
        //  Brief bypass check pauses may retain evidence, but never add time.
        if (lastMotorLeft != lastMotorRight || adaptiveLastDriveAt >= 0 && now19 - adaptiveLastDriveAt > 1200) {
            clearAdaptiveEvidence()
        }
        
        adaptiveLastTick = -1
        return
    }
    
    let delta6 = adaptiveLastTick >= 0 ? now19 - adaptiveLastTick : 0
    if (delta6 > 200 || adaptiveEvidenceSince >= 0 && now19 - adaptiveEvidenceSince > 2500) {
        clearAdaptiveEvidence()
        delta6 = 0
    }
    
    if (adaptiveLastRange > 0 && Math.abs(range8 - adaptiveLastRange) > 25) {
        adaptiveForwardPower = Math.max(20, adaptiveForwardPower - 10)
        adaptiveUncertainUntil = now19 + 1000
        clearAdaptiveEvidence()
        delta6 = 0
    }
    
    let cap3 = adaptivePowerCeiling(range8)
    if (adaptiveForwardPower > cap3) {
        adaptiveForwardPower = cap3
        clearAdaptiveEvidence()
        delta6 = 0
    }
    
    if (adaptiveEvidenceSince < 0) {
        adaptiveEvidenceSince = now19
        adaptiveAnchorRange = range8
    }
    
    adaptiveLastTick = now19
    adaptiveLastDriveAt = now19
    adaptiveLastRange = range8
    adaptiveMovingMs = Math.min(2000, adaptiveMovingMs + delta6)
    adaptiveSamples = Math.min(40, adaptiveSamples + 1)
    let risk = neuralStuckConfirmed() || earlyRiskConfirmed() || collisionRiskConfirmed() || requiredExitClearance() > BYPASS_CLEAR_CM
    let permit = range8 > ADAPTIVE_BOOST_MIN_CM && !risk && now19 >= adaptiveFailureUntil && now19 >= adaptiveUncertainUntil && adaptiveMovingMs >= 600 && adaptiveSamples >= 5 && now19 - adaptiveLastIncreaseAt >= 800 && Math.abs(range8 - adaptiveAnchorRange) >= 3
    if (permit && adaptiveForwardPower < cap3) {
        adaptiveForwardPower = Math.min(cap3, adaptiveForwardPower + 5)
        adaptiveLastIncreaseAt = now19
        serial.writeLine("POWER,AUTO," + ("" + adaptiveForwardPower) + ",MAX," + ("" + driveSpeed))
        clearAdaptiveEvidence()
    }
    
}

//  Preferences survive normal power cycles via one new row type in the existing
//  log. No per-tick writes, no auto erase; full/incompatible flash cannot save.
function markSettingsChanged() {
    
    settingsDirty = speedLevel != savedSpeedLevel
    settingsChangedAt = input.runningTime()
}

function restorePreferenceRow(row4: string) {
    
    let v = _py.py_string_split(row4, ":")
    if (v.length != 2 || v[0] != "2") {
        return
    }
    
    let level3 = parseFloat(v[1])
    if (!(level3 >= 1 && level3 <= 5 && level3 == Math.round(level3) && v[1] == "" + ("" + level3))) {
        return
    }
    
    speedLevel = level3
    driveSpeed = speedPowers[level3 - 1]
    adaptiveForwardPower = Math.min(adaptiveForwardPower, driveSpeed)
    savedSpeedLevel = level3
    settingsRestored = true
    settingsDirty = false
}

function flushPreferences() {
    
    if (!settingsDirty || input.runningTime() - settingsChangedAt < 2000 || !eventFlashAllowed() || aiParking || remoteDirection != "" || remoteBrakeUntil >= 0) {
        return
    }
    
    let level4 = speedLevel
    flashBusy = true
    logInternalEvent("PIPCFG1", 0, input.runningTime(), 0, "2:" + ("" + level4), "")
    flashBusy = false
    if (!flashFull) {
        savedSpeedLevel = level4
        settingsDirty = speedLevel != savedSpeedLevel
        queueBLE("PREF," + ("" + activeSpeedLevel()) + ",SAVE," + preferenceSaveStatus())
    }
    
}

function routeDirectionCooling(range9: number, left15: boolean): boolean {
    let storedHeading3: number;
    let at2: number;
    let age3: number;
    let outcome3: number;
    if (!(range9 > PIVOT_STOP_CM && range9 <= 180)) {
        return false
    }
    
    let newestFailure = -1
    let lastOutcomeAt = -1
    let lastOutcome = -1
    let failures = 0
    let now20 = input.runningTime()
    let queryHeading3 = compassTurnBusy ? compassStartHeading : scanContextHeading
    let u = 0
    for (u = 0; u < exitChoiceMemory.length; u += 5) {
        if (exitChoiceMemory[u + 1] == 1 != left15 || Math.abs(exitChoiceMemory[u] - range9) > 10) {
            continue
        }
        
        storedHeading3 = exitChoiceMemory[u + 4]
        if (queryHeading3 >= 0 && storedHeading3 >= 0 && Math.abs(compassDelta(storedHeading3, queryHeading3)) > 35) {
            continue
        }
        
        at2 = exitChoiceMemory[u + 3]
        age3 = now20 - at2
        if (age3 < 0 || age3 > 90000) {
            continue
        }
        
        if (exitChoiceMemory[u + 2] == 0) {
            newestFailure = Math.max(newestFailure, at2)
            failures += 1
        }
        
        outcome3 = exitChoiceMemory[u + 2]
        if ((outcome3 == 0 || outcome3 == 1) && at2 >= lastOutcomeAt) {
            lastOutcomeAt = at2
            lastOutcome = outcome3
            if (outcome3 == 1) {
                failures = 0
            }
            
        }
        
    }
    if (newestFailure < 0 || lastOutcome != 0) {
        return false
    }
    
    return now20 - newestFailure <= (failures >= 2 ? 90000 : 45000)
}

function preferenceSaveStatus(): string {
    
    if (!settingsDirty) {
        return "SAVED"
    }
    
    if (!flashReady) {
        return "UNAVAILABLE"
    }
    
    if (flashFull) {
        return "FLASH_FULL"
    }
    
    return "PENDING"
}

function primeSadCruisePower(): number {
    let checked3: number;
    let startPower: number;
    
    sadCruisePrime = false
    let live4 = currentDistance()
    if (userSpeedControl) {
        //  Preserve the fresh stopped launch check, but never choose speed from AI.
        if (!running || !autonomousEnabled || !sadContinuous || followEnabled || bypassActive || recovering || hazards || obstacleRecoveryRequested || live4 <= 160 || lastMotorLeft > 0 || lastMotorRight > 0) {
            return live4
        }
        
        checked3 = stopAndCheck()
        adaptiveForwardPower = driveSpeed
        clearAdaptiveEvidence()
        return checked3
    }
    
    if (!running || !autonomousEnabled || !sadContinuous || followEnabled || bypassActive || recovering || hazards || obstacleRecoveryRequested || live4 <= 160 || lastMotorLeft > 0 || lastMotorRight > 0 || input.runningTime() < adaptiveFailureUntil || input.runningTime() < adaptiveUncertainUntil || requiredExitClearance() > BYPASS_CLEAR_CM || neuralStuckConfirmed() || earlyRiskConfirmed() || collisionRiskConfirmed()) {
        return live4
    }
    
    //  A small one-time starting-power allowance requires two NEW stopped
    //  echoes in open space; elapsed time or flat moving sonar is not a boost.
    let checked4 = stopAndCheck()
    if (!running) {
        return checked4
    }
    
    if (checked4 > 160) {
        startPower = Math.min(driveSpeed, 20 + speedLevel * 5)
        adaptiveForwardPower = Math.min(adaptivePowerCeiling(checked4), Math.max(adaptiveForwardPower, startPower))
        clearAdaptiveEvidence()
    }
    
    return checked4
}

//  Fixed, time-only normal acceleration. Never requires inferred movement,
//  a neural score, changing sonar, or a route-outcome confidence value.
function userCruiseRamp(target: number): number {
    let increase: number;
    
    //  Target is already safety/manoeuvre limited. Immediate normal AUTO
    //  output is requested, not a launch boost followed by a low-power phase.
    if (fixedAutoForward()) {
        return target
    }
    
    if (!userSpeedControl) {
        return target
    }
    
    let previous4 = lastMotorLeft > 0 && lastMotorLeft == lastMotorRight ? lastMotorLeft : 0
    if (target <= previous4) {
        return target
    }
    
    let now21 = input.runningTime()
    if (smoothAutonomousDrive()) {
        //  One shared normal-cruise writer. At the usual 30ms navigation tick,
        //  use 1–2 points instead of v2.11's discrete +5-point / 60ms steps.
        //  Purely time-based; no AI score or inferred wheel movement required.
        //  Fixed launch request to reduce time below a possible motor/floor
        //  breakaway threshold. Not a measured threshold or a timed boost.
        //  Never exceed the selected level or an active manoeuvre limit, and
        //  do not drop back to a lower cruise request after starting.
        if (previous4 <= 0) {
            nextUserCruiseIncreaseAt = now21 + 15
            return Math.min(target, 30)
        }
        
        if (now21 < nextUserCruiseIncreaseAt) {
            return previous4
        }
        
        //  A delayed fiber may advance only two points, never catch up in a
        //  large jump or run a loop of queued motor commands.
        increase = Math.min(2, 1 + Math.idiv(now21 - nextUserCruiseIncreaseAt, 15))
        nextUserCruiseIncreaseAt = now21 + 15
        return Math.min(target, previous4 + increase)
    }
    
    //  Historical ordinary-roam path only. Explicit Follow and BLE manual
    //  driving retain their own separate acceleration/braking controllers.
    if (previous4 > 0 && now21 < nextUserCruiseIncreaseAt) {
        return previous4
    }
    
    nextUserCruiseIncreaseAt = now21 + 60
    return Math.min(target, previous4 + 10)
}

function sadRecheckPolicyActive() {
    
    return boundedSadRechecks && sadContinuous && autonomousEnabled && !followEnabled && !followModeSelected && !remoteManual
}

function resetSadRecheckState() {
    
    sadRecheckEpisodes = 0
    sadStuckCooldownUntil = 0
    sadCruiseEvidenceSince = -1
    sadCruiseEvidenceRange = 0
    sadCruiseEvidenceSequence = -1
}

function observeSadCruiseEvidence() {
    
    if (!sadRecheckPolicyActive()) {
        return
    }
    
    let range10 = currentDistance()
    let eligible = running && !recovering && !hazards && !obstacleRecoveryRequested && !startupPending && !startupWarning && dockMode != 4 && stopReason == "FORWARD_REQUESTED_UNVERIFIED" && lastMotorLeft > 0 && lastMotorLeft == lastMotorRight && range10 > STOP_CM
    if (!eligible) {
        sadCruiseEvidenceSince = -1
        sadCruiseEvidenceSequence = -1
        return
    }
    
    if (sadCruiseEvidenceSequence == sonarSequence) {
        return
    }
    
    let now22 = input.runningTime()
    sadCruiseEvidenceSequence = sonarSequence
    if (sadCruiseEvidenceSince < 0) {
        sadCruiseEvidenceSince = now22
        sadCruiseEvidenceRange = range10
        return
    }
    
    //  Only reset the repeated-search budget after sustained forward requests
    //  AND changed fresh sonar, not a timer alone or a clear stationary echo.
    //  This is still weak sensor-context evidence, NOT measured wheel travel.
    if (now22 - sadCruiseEvidenceSince >= 4000 && Math.abs(range10 - sadCruiseEvidenceRange) >= 8) {
        sadRecheckEpisodes = 0
        sadCruiseEvidenceSince = now22
        sadCruiseEvidenceRange = range10
    }
    
}

function fixedAutoForward() {
    
    return fullPowerAutoForward && autonomousEnabled && !followEnabled && !followModeSelected && !remoteManual
}

function normalForwardCeiling(): number {
    return fixedAutoForward() ? 100 : driveSpeed
}

function activeSpeedLevel(): number {
    return fixedAutoForward() ? 5 : speedLevel
}

function smoothAutonomousDrive() {
    
    return autonomousDriveSmoothing && autonomousEnabled && !followEnabled && !followModeSelected && !remoteManual
}

function checkedAutoTurnPower(): number {
    return smoothAutonomousDrive() ? Math.min(driveSpeed, 35) : AVOID_TURN_SPEED
}

function wideExitCanCruise(ahead7: number) {
    
    return smoothAutonomousDrive() && running && bypassActive && ahead7 > 160 && currentDistance() > 160 && Math.abs(currentDistance() - ahead7) <= 12 && !hazards && !recovering && !aiParking && !obstacleRecoveryRequested && requiredExitClearance() == BYPASS_CLEAR_CM && recentExitFailures == 0 && input.runningTime() >= adaptiveFailureUntil && input.runningTime() >= adaptiveUncertainUntil && !neuralStuckConfirmed() && !earlyRiskConfirmed() && !collisionRiskConfirmed()
}

function continuousSadRouteActive() {
    return continuousSadRoutes && sadContinuous && smoothAutonomousDrive() && bypassActive
}

//  All entry callers have already stopped for directional checks and accepted
//  requiredExitClearance(). Keep shared live sonar; no fresh stopped check per
//  timer tick, and no drive/stop/drive distance or timed travel quota.
function runContinuousSadRoute() {
    
    if (!continuousSadRouteActive() || !running) {
        return
    }
    
    if (checkRememberedApproach()) {
        return
    }
    
    let ahead8 = currentDistance()
    if (ahead8 <= 0) {
        queueRoamingExitScan("NO_FORWARD_ECHO")
        return
    }
    
    if (ahead8 <= STOP_CM) {
        reportStop("OBJECT_AHEAD")
        return
    }
    
    //  The separate near-route continuation guard is retained, not conflated
    //  with the normal 10cm straight-forward emergency threshold.
    if (ahead8 <= BYPASS_CONTINUE_CM || !bypassMoveIssued && ahead8 <= requiredExitClearance()) {
        queueRoamingExitScan("BYPASS_REBLOCKED")
        return
    }
    
    dockMode = 0
    //  Expire only route-monitoring context, NOT motor movement. Normal
    //  cruising resumes in the same call without a zero command or new scan.
    if (input.runningTime() - bypassStartedAt >= 8000) {
        bypassActive = false
        clearCruiseSince = -1
        sadCruisePrime = false
        roamCruiseStep()
        return
    }
    
    let power6 = userCruiseRamp(adaptiveRequestedPower(ahead8))
    if (!running || !continuousSadRouteActive()) {
        return
    }
    
    if (power6 <= 0) {
        reportStop("OBJECT_AHEAD")
        return
    }
    
    stopReason = "FORWARD_REQUESTED_UNVERIFIED"
    bypassMoveIssued = true
    bypassSteps = 1
    setWheels(power6, power6)
    //  Save rough sonar without pausing the motors. Existing flash buffering
    //  remains responsible for stopped-only persistence.
    if (input.runningTime() - lastCruiseSavedAt >= 2000) {
        rememberScan([ahead8, 0, 0, 0])
        lastCruiseSavedAt = input.runningTime()
    }
    
}

//  ---------- WATCH-ONLY EXPERIMENTAL DATA COLLECTION ----------
//  Old WATCH model removed. Historical log rows remain readable/preserved.
//  No WATCH data is read by any controller, speed, safety or mode function.
function watchParked() {
    
    return !running && !remoteManual && !closeSearchPending && !closeSearchBusy && !startRequested && !obstacleRecoveryRequested && !hazardEscapePending && !startupPending && !startupWarning && lastMotorLeft == 0 && lastMotorRight == 0
}

basic.forever(function on_forever12() {
    //  Former WATCH writer removed.
    basic.pause(200)
})
//  ---------- BOUNDED COMPASS-ASSISTED 180-DEGREE STUCK ESCAPE ----------
//  Field/stability gates reject some interference, NOT all magnetic errors.
//  No side/rear sensing: front clearance does not prove a safe swept area.
function compassDelta(from2: number, to: number): number {
    return (to - from2 + 540) % 360 - 180
}

function compassReadStopped(): number {
    //  Compass removed: no sensor access, calibration or heading authority.
    return -1
}

function compassReadSamples(): number {
    //  Compass removed: no sensor access, calibration or heading authority.
    return -1
}

function compassTurnContext() {
    
    return compassTurnBusy && running && autonomousEnabled && !followEnabled && !followModeSelected && !remoteManual && !compassPreparing && !hazards && !aiParking
}

function compassTurnStop(reason9: string) {
    
    setWheels(0, 0)
    noteCompassDirectionFailure(reason9)
    indicatingLeft = false
    indicatingRight = false
    compassTurnBusy = false
    //  A user/mode cancellation must retain its own state and reason.
    if (!running) {
        return
    }
    
    serial.writeLine("COMPASS,STOP," + reason9 + ",LAST," + ("" + compassLastHeading))
    reportStop(reason9)
}

function compassStuckHalfTurn() {
    //  Compass removed: no sensor access, calibration or heading authority.
    return
}

//  ---------- SHORT-LIVED FAILED-CHOICE MEMORY ----------
//  Similar range/heading is NOT object recognition or verified motor stall.
function failedContextMatches(range12: number, heading3: number, base9: number): boolean {
    if (Math.abs(failedDirections[base9] - range12) > 15) {
        return false
    }
    
    let storedHeading4 = failedDirections[base9 + 2]
    return heading3 < 0 || storedHeading4 < 0 || Math.abs(compassDelta(storedHeading4, heading3)) <= 35
}

function rememberFailedDirection(range13: number, left17: boolean, heading4: number) {
    
    if (!failedDirectionMemoryEnabled || !(range13 > PIVOT_STOP_CM && range13 <= 500)) {
        return
    }
    
    let now23 = input.runningTime()
    let c = 0
    while (c < failedDirections.length) {
        if (failedDirections[c + 1] == 1 == left17 && failedContextMatches(range13, heading4, c)) {
            failedDirections[c] = range13
            failedDirections[c + 2] = heading4
            failedDirections[c + 3] = now23
            return
        }
        
        c += 4
    }
    if (failedDirections.length >= 32) {
        for (let g = 4; g < failedDirections.length; g++) {
            failedDirections[g - 4] = failedDirections[g]
        }
        for (let h = 0; h < 4; h++) {
            _py.py_array_pop(failedDirections)
        }
    }
    
    failedDirections.push(range13)
    failedDirections.push(left17 ? 1 : 0)
    failedDirections.push(heading4)
    failedDirections.push(now23)
}

function failedDirectionCooling(range14: number, left18: boolean, heading5: number): boolean {
    let age4: number;
    
    if (!failedDirectionMemoryEnabled) {
        return false
    }
    
    let now24 = input.runningTime()
    let i2 = 0
    while (i2 < failedDirections.length) {
        age4 = now24 - failedDirections[i2 + 3]
        if (age4 >= 0 && age4 < FAILED_DIRECTION_TTL_MS && failedDirections[i2 + 1] == 1 == left18 && failedContextMatches(range14, heading5, i2)) {
            return true
        }
        
        i2 += 4
    }
    return false
}

function bothFailedDirectionsCooling(range15: number, heading6: number) {
    return failedDirectionCooling(range15, true, heading6) && failedDirectionCooling(range15, false, heading6)
}

function noteCompassDirectionFailure(reason10: string) {
    
    if (!compassChoiceAttempted) {
        return
    }
    
    //  Sensor faults or user/mode cancellation must NOT teach a bad route.
    if (reason10 == "COMPASS_TURN_NO_PROGRESS" || reason10 == "COMPASS_TURN_BLOCKED" || reason10 == "OBJECT_AHEAD" || reason10 == "MORE_TURN_CLEARANCE_NEEDED" || reason10 == "COMPASS_TURN_NO_CLEARANCE") {
        rememberFailedDirection(compassChoiceRange, compassChoiceLeft, compassStartHeading)
    }
    
    compassChoiceAttempted = false
}

//  ---------- EXPLAINABLE STOP AUDIT (NOT TRAINING LABELS) ----------
function stopCategory(reason11: string): string {
    if (reason11 == "USER_STOP") {
        return "USER_OR_MODE"
    }
    
    if (reason11.indexOf("TIMEOUT") >= 0 && reason11.indexOf("REMOTE") == 0) {
        return "MANUAL_LINK"
    }
    
    if (reason11.indexOf("LIMIT") >= 0 || reason11 == "ESCAPE_BOTH_DIRECTIONS_COOLING") {
        return "RETRY_LIMIT"
    }
    
    if (reason11.indexOf("COMPASS") == 0) {
        return "COMPASS"
    }
    
    if (reason11.indexOf("ECHO") >= 0) {
        return "SONAR_MISSING"
    }
    
    if (reason11.indexOf("OBJECT") >= 0 || reason11.indexOf("CLEARANCE") >= 0 || reason11.indexOf("TOO_CLOSE") >= 0 || reason11 == "AI_PARKED" || reason11.indexOf("TURN_CLEAR") >= 0) {
        return "OBJECT_OR_CLEARANCE"
    }
    
    if (reason11.indexOf("REMOTE") == 0) {
        return "MANUAL_CONTROL"
    }
    
    if (reason11.indexOf("STUCK") >= 0 || reason11.indexOf("EXIT") >= 0 || reason11.indexOf("PATH") >= 0 || reason11.indexOf("DETOUR") >= 0 || reason11.indexOf("RISK") >= 0) {
        return "ROUTE_CHECK"
    }
    
    return "OTHER"
}

function stopExplanation(reason12: string): string {
    if (reason12 == "SAD_RECHECK_LIMIT") {
        return "Repeated route checks reached their limit"
    }
    
    if (reason12 == "RECOVERY_LIMIT") {
        return "Reverse recovery attempts exhausted"
    }
    
    if (reason12 == "COMPASS_TURN_LIMIT") {
        return "Compass pivot count exhausted"
    }
    
    if (reason12 == "COMPASS_TURN_TIMEOUT") {
        return "Compass turn time budget exhausted"
    }
    
    if (reason12 == "COMPASS_TURN_OVERSHOOT") {
        return "Estimated turn exceeded its allowed angle"
    }
    
    if (reason12 == "COMPASS_TURN_NO_CLEARANCE") {
        return "Insufficient front clearance for compass turn"
    }
    
    if (reason12 == "COMPASS_UNRELIABLE" || reason12 == "COMPASS_TURN_INCONSISTENT") {
        return "Heading readings unreliable or inconsistent"
    }
    
    if (reason12 == "COMPASS_NOT_READY") {
        return "Compass not initialised"
    }
    
    if (reason12 == "COMPASS_TURN_NO_PROGRESS") {
        return "Heading changed too little during turn requests"
    }
    
    if (reason12 == "COMPASS_TURN_BLOCKED") {
        return "Opposite heading reached but route clearance insufficient"
    }
    
    if (reason12 == "ESCAPE_BOTH_DIRECTIONS_COOLING") {
        return "Both directions recently failed in similar context"
    }
    
    let group = stopCategory(reason12)
    if (group == "USER_OR_MODE") {
        return "Stopped by control input or mode change"
    }
    
    if (group == "MANUAL_LINK") {
        return "Manual command heartbeat expired"
    }
    
    if (group == "RETRY_LIMIT") {
        return "Bounded retry or turn limit reached"
    }
    
    if (group == "SONAR_MISSING") {
        return "Front echo missing or stale"
    }
    
    if (group == "OBJECT_OR_CLEARANCE") {
        return "Object or insufficient clearance"
    }
    
    if (group == "COMPASS") {
        return "Compass turn stopped by its safety checks"
    }
    
    if (group == "ROUTE_CHECK") {
        return "Route check requested or route failed"
    }
    
    if (group == "MANUAL_CONTROL") {
        return "Manual driving stopped"
    }
    
    return "Controller stop; inspect exact reason code"
}

//  Logged controller summaries, NOT literal thoughts or proof of physical motion.
//  Keep existing CSV columns and PIPS2/PIP1/PIPD1 payloads unchanged.
function decisionSummaryText(reason: string): string {
    if (reason == "BOOT") {
        return "Firmware started - waiting for explicit physical start"
    }
    
    if (reason == "STARTUP_COUNTDOWN") {
        return "Countdown active - motors remain gated before initial scan"
    }
    
    if (reason == "POSSIBLY_STUCK") {
        return "Front readings changed little during forward commands - checking route - actual stall unconfirmed"
    }
    
    if (reason == "COMPASS_UNRELIABLE" || reason == "COMPASS_TURN_INCONSISTENT") {
        return "Heading quality check failed - stopped - no blind compass turn"
    }
    
    if (reason == "NO_FORWARD_ECHO") {
        return "Front echo missing or stale - movement stopped"
    }
    
    if (reason == "OBJECT_AHEAD") {
        return "Front obstacle threshold reached - movement stopped before eligible bounded recovery"
    }
    
    if (reason == "USER_STOP") {
        return "Physical or mode stop processed - movement commands cancelled"
    }
    
    if (reason == "FORWARD_REQUESTED_UNVERIFIED") {
        return "Forward motor power requested - actual wheel motion unmeasured"
    }
    
    if (reason == "WAITING_TO_SCAN" || reason == "SCANNING_FOR_EXIT") {
        return "Checking route choices with sonar - clearance not guaranteed"
    }
    
    if (reason == "TIMED_HAZARD_ESCAPE" || reason == "REVERSING_BRIEFLY") {
        return "Bounded recovery reverse stage - rear clearance is not sensed"
    }
    
    if (reason == "RECOVERY_LIMIT") {
        return "Recovery budget exhausted - stopped until explicit restart"
    }
    
    if (reason == "READY") {
        return "Stopped and waiting for physical start"
    }
    
    return "Controller state recorded - inspect exact PHASE code and requested powers"
}

function queueDecisionSummary(reason: string) {
    
    //  Bounded RAM only here. Never write flash from the moving/STOP path.
    if (!flashReady || flashFull) {
        return
    }
    
    let safeReason = reason.replace(",", ";").replace("\n", " ")
    let summary = "PHASE=" + safeReason + "|DECISION=" + decisionSummaryText(reason)
    if (pendingDecisionRows.length >= 8) {
        pendingDecisionRows.shift()
        droppedDecisionRows += 1
    }
    
    let metadata = "FW=" + AI_VERSION + "|KIND=CONTROLLER_SUMMARY|REQUEST_L=" + ("" + lastMotorLeft) + "|REQUEST_R=" + ("" + lastMotorRight) + "|RUN_FLAG=" + ("" + (running ? 1 : 0)) + "|RETRIES=" + ("" + escapeAttemptCount) + "|MOOD=" + personalityMode + "|LIGHT_FILTERED=" + ("" + ambientLightLevel) + "|LIGHT_SAMPLES=" + ("" + lightSampleCount) + "|AUTO_HEADLIGHT_REQUEST=" + ("" + (automaticHeadlightsOn ? 1 : 0)) + "|LAST_ACCEPTED_HEADING=" + ("" + compassLastHeading) + "|LAST_ACCEPTED_FIELD=" + ("" + compassLastField) + "|DROPPED_BEFORE=" + ("" + droppedDecisionRows)
    metadata += "|PROG=" + ("" + progressEvidenceCount) + "/" + ("" + progressEvidenceSpan) + "/" + ("" + progressEvidenceDelta10) + "/" + ("" + progressEvidenceRate10) + "/" + ("" + (progressEvidenceAt >= 0 ? input.runningTime() - progressEvidenceAt : -1))
    metadata += "|MAG=DISABLED/0/-1/-1/-1"
    metadata += "|DRV=" + ("" + wheelDriverCalls) + "/" + ("" + wheelDriverLeft) + "/" + ("" + wheelDriverRight) + "/" + ("" + (wheelDriverAt >= 0 ? input.runningTime() - wheelDriverAt : -1))
    metadata += "|ECHO=" + ("" + sonarDistance) + "/" + ("" + (input.runningTime() - sonarUpdatedAt))
    metadata += "|MOTOR=" + motorState + "/" + ("" + motorRequestSequence) + "/" + ("" + motorSentEpoch) + "/" + ("" + motorHandoverCount)
    let row = "" + nextDecisionId + "," + ("" + input.runningTime()) + "," + ("" + currentDistance()) + "," + summary + "," + metadata
    nextDecisionId += 1
    pendingDecisionRows.push(row)
}

function observeDecisionSummary() {
    
    if (!flashReady || flashFull) {
        return
    }
    
    if (!decisionBootQueued) {
        queueDecisionSummary("BOOT")
        decisionBootQueued = true
    }
    
    let now = input.runningTime()
    if (now - lastDecisionPollAt < 1000) {
        return
    }
    
    lastDecisionPollAt = now
    let key = stopReason + ":" + ("" + (running ? 1 : 0)) + ":" + personalityMode + ":" + ("" + (automaticHeadlightsOn ? 1 : 0))
    if (key != lastDecisionKey) {
        lastDecisionKey = key
        queueDecisionSummary(stopReason)
    }
    
}

function flushOneParkedDecision() {
    
    //  Existing local parked interlock plus zero-priority background logging.
    if (!watchParked() || flashBusy || !flashReady || flashFull || pendingDecisionRows.length == 0 || pendingFlashRows.length > 0 || pendingSensorRows.length > 0 || pendingEscapeRows.length > 0 || pendingStopRows.length > 0) {
        return
    }
    
    let fields = _py.py_string_split(pendingDecisionRows[0], ",")
    if (fields.length != 5) {
        pendingDecisionRows.shift()
        return
    }
    
    flashBusy = true
    logInternalEvent("PIPT1", parseFloat(fields[0]), parseFloat(fields[1]), parseFloat(fields[2]), fields[3], fields[4])
    flashBusy = false
    if (!flashFull) {
        pendingDecisionRows.shift()
    }
    
}

function recordStopDiagnostic(reason13: string, front: number, beforeLeft: number, beforeRight: number) {
    
    //  Motor-off action occurs before audit creation/transmission/storage.
    let payload = reason13 + ":" + stopCategory(reason13) + ":" + ("" + beforeLeft) + ":" + ("" + beforeRight) + ":" + ("" + lastMotorLeft) + ":" + ("" + lastMotorRight) + ":" + ("" + escapeAttemptCount) + ":" + ("" + compassLastHeading)
    let row5 = "" + ("" + nextStopId) + "," + ("" + input.runningTime()) + "," + ("" + front) + "," + payload
    nextStopId += 1
    if (recentStopRows.length >= 24) {
        recentStopRows.shift()
    }
    
    recentStopRows.push(row5)
    if (pendingStopRows.length >= 24) {
        pendingStopRows.shift()
        droppedStopRows += 1
    }
    
    pendingStopRows.push(row5)
    queueDecisionSummary(reason13)
    serial.writeLine("STOPDIAG," + row5 + ",TEXT," + stopExplanation(reason13))
}

function flushOneParkedStopDiagnostic() {
    
    if (!watchParked() || flashBusy || !flashReady || flashFull || pendingStopRows.length == 0 || pendingFlashRows.length > 0 || pendingSensorRows.length > 0 || pendingEscapeRows.length > 0) {
        return
    }
    
    let fields7 = _py.py_string_split(pendingStopRows[0], ",")
    if (fields7.length != 4) {
        pendingStopRows.shift()
        return
    }
    
    flashBusy = true
    logInternalEvent("PIPD1", parseFloat(fields7[0]), parseFloat(fields7[1]), parseFloat(fields7[2]), fields7[3], AI_VERSION + ":" + ("" + droppedStopRows))
    flashBusy = false
    if (!flashFull) {
        pendingStopRows.shift()
    }
    
}

basic.forever(function on_forever13() {
    observeDecisionSummary()
    flushOneParkedStopDiagnostic()
    flushOneParkedDecision()
    basic.pause(200)
})
//  ---------- MICROSOFT-STYLE TURN-RATIO STEERING ADAPTER ----------
//  Adapted from microsoft/microbit-robot RobotDriver.updateSpeed wheel mixing.
//  Pinned commit: 8920ff46ad4f853fe8d513330559237b7f57885f.
//  Original: https://github.com/microsoft/microbit-robot/blob/8920ff46ad4f853fe8d513330559237b7f57885f/robotdriver.ts
//  This is NOT the complete upstream driver. No upstream background workers,
//  radio/line assists, drift, speed/turn smoothing or duration waiting copied.
//  Pip retains its explicit stop, driver, interlocks, timing and compass policy.
//  Use explicit value/magnitude argument order on BOTH channel clamps here,
//  preserving negative wheel signs with ordinary signed bounds.
/** 

MIT License

Copyright (c) Microsoft Corporation.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE


 */
function microsoftSteeringClamp(value4: number, magnitude: number): number {
    return Math.max(-magnitude, Math.min(magnitude, Math.round(value4)))
}

function microsoftSteeringPair(turnRatio: number, speed2: number): number[] {
    //  Fail closed for NaN/infinity/absurd inputs; no incoming BLE STEER command
    //  is introduced. These inputs are internal bounded navigation requests.
    if (!(turnRatio >= -1000000 && turnRatio <= 1000000 && speed2 >= -1000000 && speed2 <= 1000000)) {
        return [0, 0]
    }
    
    turnRatio = microsoftSteeringClamp(turnRatio, 200)
    speed2 = microsoftSteeringClamp(speed2, 100)
    let left19 = 0
    let right6 = 0
    if (turnRatio < 0) {
        right6 = speed2
        left19 = speed2 * (1 + turnRatio / 100)
    } else {
        left19 = speed2
        right6 = speed2 * (1 - turnRatio / 100)
    }
    
    let magnitude2 = Math.abs(speed2)
    return [microsoftSteeringClamp(left19, magnitude2), microsoftSteeringClamp(right6, magnitude2)]
}

function microsoftSteerWheels(turnRatio2: number, speed3: number) {
    
    if (!running) {
        setWheels(0, 0)
        return
    }
    
    let pair3 = microsoftSteeringPair(turnRatio2, speed3)
    //  All real motor requests continue through Pip's central safety interlock.
    setWheels(pair3[0], pair3[1])
}

//  v2.27: WATCH-ONLY impact candidate detector, 20ms requested cadence.
//  Thresholds are uncalibrated hypotheses. A bump may trigger; a slow push may not.
//  No inference that movement occurred, no motor/recovery requests.
function observeImpactCandidate() {
    
    let now25 = input.runningTime()
    let eligible2 = running && !remoteManual && !recovering && !startupWarning && !hazards && !aiParking && dockMode != 4 && !compassTurnBusy && lastMotorLeft >= 20 && lastMotorLeft == lastMotorRight
    let x4 = input.acceleration(Dimension.X)
    let y4 = input.acceleration(Dimension.Y)
    let z3 = input.acceleration(Dimension.Z)
    if (!eligible2) {
        impactEligibleSince = -1
        impactPrevValid = false
        return
    }
    
    if (impactEligibleSince < 0) {
        impactEligibleSince = now25
    }
    
    let span = now25 - impactPreviousSampleAt
    let fresh = impactPrevValid && span >= 10 && span <= 80
    let change = Math.abs(x4 - impactPrevX) + Math.abs(y4 - impactPrevY) + Math.abs(z3 - impactPrevZ)
    let magnitudeSquared = x4 * x4 + y4 * y4 + z3 * z3
    if (fresh && now25 - impactEligibleSince >= 500 && now25 - impactLastAt >= 3000 && change >= 900 && magnitudeSquared >= 1600 * 1600) {
        impactLastAt = now25
        impactWhiteUntil = now25 + 650
        impactBeepPending = true
        serial.writeLine("IMPACT_CANDIDATE," + ("" + now25) + ",WATCH_ONLY,NO_REVERSE,JOLT_MG," + ("" + change) + ",FRONT_CM," + ("" + currentDistance()))
        queueBLE("IMPACT_CANDIDATE,WATCH_ONLY,NO_REVERSE")
    }
    
    impactPrevX = x4
    impactPrevY = y4
    impactPrevZ = z3
    impactPrevValid = true
    impactPreviousSampleAt = now25
}

basic.forever(function on_forever14() {
    observeImpactCandidate()
    basic.pause(20)
})
basic.forever(function on_forever15() {
    
    //  Suppress a pending indicator after a stop/cancel; never sample mic.
    //  v2.29: sound reserved exclusively for commanded reverse.
    if (impactBeepPending) {
        impactBeepPending = false
    }
    
    basic.pause(20)
})
//  A command-state indicator, NOT measured wheel motion.
function reverseCommanded() {
    return (running || remoteManual) && lastMotorLeft < 0 && lastMotorRight < 0 && lastMotorLeft >= -100 && lastMotorRight >= -100
}

//  Command-state helper retained for lights; speaker sounds disabled.
function indicatedTurnCommanded() {
    
    return (running || remoteManual) && !hazards && !hazardEscapePending && !reverseCommanded() && (indicatingLeft || indicatingRight) && lastMotorLeft != lastMotorRight && lastMotorLeft >= -100 && lastMotorRight >= -100
}

//  Silent compatibility helper retained so unrelated motor callers are unchanged.
function setDrivingTone(frequency: number) {
    
    //  All speaker sounds removed at user request; never dispatch a tone.
    drivingToneHz = 0
}

function updateDrivingSound() {
    
    indicatorClickWasLit = false
    indicatorClickUntil = 0
    drivingToneHz = 0
}

basic.forever(function on_forever16() {
    
    if (!logoControlsAllowed()) {
        logoDownAt = -1
    }
    
    updateDrivingSound()
    basic.pause(10)
})
//  Stop reverse early after three NEW fresh echoes >=30cm with stability gates. Always recheck while
//  stopped afterwards. This is a front reading, NOT rear clearance or distance travelled.
function waitForReverseClearance(milliseconds3: number): boolean {
    let cm2: number;
    //  Refresh only the reverse already authorised by the caller. Never arm a
    //  reverse from this wait helper, extend its deadline, or adopt a newer run.
    let reverseEpoch = controlEpoch
    let reverseLeft = lastMotorLeft
    let reverseRight = lastMotorRight
    if (!running || reverseLeft >= 0 || reverseRight >= 0) {
        return false
    }
    
    let started = input.runningTime()
    let deadline8 = started + milliseconds3
    let lastSequence = sonarSequence
    let clearSamples = 0
    let clearSince = -1
    while (running && reverseEpoch == controlEpoch && input.runningTime() < deadline8) {
        if (lastMotorLeft != reverseLeft || lastMotorRight != reverseRight) {
            return false
        }
        
        cm2 = currentDistance()
        if (cm2 <= 0) {
            reportStop("NO_FORWARD_ECHO")
            return false
        }
        
        if (sonarSequence != lastSequence) {
            lastSequence = sonarSequence
            if (cm2 >= REVERSE_CLEAR_CM) {
                if (clearSince < 0) {
                    clearSince = input.runningTime()
                }
                
                clearSamples += 1
            } else {
                clearSamples = 0
                clearSince = -1
            }
            
            //  v2.42: isolated high echoes cannot end the burst immediately.
            //  Still bounded by the caller's original deadline; no rear sensing.
            if (clearSamples >= 3 && clearSince >= 0 && input.runningTime() - clearSince >= 150 && input.runningTime() - started >= 250) {
                setWheels(0, 0)
                serial.writeLine("RECOVERY,REVERSE_TARGET_ECHO,CM," + ("" + cm2) + ",STABLE_MS," + ("" + (input.runningTime() - clearSince)))
                return running && reverseEpoch == controlEpoch
            }
            
        }
        
        //  setWheels retains permission/sonar checks and the existing 150 ms
        //  reverse resend cache. No power boost or extra reverse time is added.
        setWheels(reverseLeft, reverseRight)
        if (!running || reverseEpoch != controlEpoch || lastMotorLeft != reverseLeft || lastMotorRight != reverseRight) {
            return false
        }
        
        if (!waitWhileRunning(10)) {
            return false
        }
        
    }
    return running && reverseEpoch == controlEpoch
}

function rememberApproachContext(closeCm: number) {
    //  Compass removed: no sensor access, calibration or heading authority.
    return
}

function checkRememberedApproach(): boolean {
    //  Compass removed: no sensor access, calibration or heading authority.
    return false
}

//  Boxer-inspired steering style, not Boxer firmware or sensor capability.
//  Optional arc in roomy EXIT SEARCHES only. It does not replace the controller,
//  cardinal startup scan, tight pivots or manual driving. Compass arcs disabled.
//  Return >=60: accepted front range; 0: skipped; -2: attempted, fallback; -1: stopped.
function tryAutonomousExitArc(left20: boolean): number {
    //  Compass removed: no sensor access, calibration or heading authority.
    return 0
}

//  v2.41: simulation-trained reward tree; OBSERVATION ONLY, no motor authority.
//  Experimental, unreliable and not calibrated to real Pip. Values are reward
//  estimates, NOT confidence or proof of safe actions. Model is sklearn-trained;
//  exact learned tree ported to TypeScript, NOT an emlearn C runtime integration.
let watchTreeLeft = [1, 2, 3, 4, 5, 6, 7, -1, -1, -1, 11, 12, -1, -1, 15, -1, -1, 18, 19, 20, -1, -1, -1, -1, 25, 26, 27, -1, -1, 30, 31, -1, -1, 34, -1, -1, -1, 38, 39, 40, 41, 42, -1, -1, 45, -1, -1, 48, 49, -1, -1, 52, -1, -1, 55, 56, 57, -1, -1, 60, -1, -1, 63, -1, 65, -1, -1, 68, 69, 70, -1, -1, 73, 74, -1, -1, 77, -1, -1, -1, 81, 82, 83, 84, 85, 86, -1, -1, -1, 90, 91, -1, -1, 94, -1, -1, 97, 98, 99, -1, -1, 102, -1, -1, 105, 106, -1, -1, 109, -1, -1, 112, 113, -1, -1, 116, 117, 118, -1, -1, 121, -1, -1, 124, -1, 126, -1, -1, 129, 130, -1, 132, 133, 134, -1, -1, 137, -1, -1, 140, 141, -1, -1, 144, -1, -1, 147, 148, 149, 150, -1, -1, 153, -1, -1, 156, 157, -1, -1, 160, -1, -1, 163, 164, 165, -1, -1, 168, -1, -1, -1]
let watchTreeRight = [80, 37, 24, 17, 10, 9, 8, -1, -1, -1, 14, 13, -1, -1, 16, -1, -1, 23, 22, 21, -1, -1, -1, -1, 36, 29, 28, -1, -1, 33, 32, -1, -1, 35, -1, -1, -1, 67, 54, 47, 44, 43, -1, -1, 46, -1, -1, 51, 50, -1, -1, 53, -1, -1, 62, 59, 58, -1, -1, 61, -1, -1, 64, -1, 66, -1, -1, 79, 72, 71, -1, -1, 76, 75, -1, -1, 78, -1, -1, -1, 128, 111, 96, 89, 88, 87, -1, -1, -1, 93, 92, -1, -1, 95, -1, -1, 104, 101, 100, -1, -1, 103, -1, -1, 108, 107, -1, -1, 110, -1, -1, 115, 114, -1, -1, 123, 120, 119, -1, -1, 122, -1, -1, 125, -1, 127, -1, -1, 146, 131, -1, 139, 136, 135, -1, -1, 138, -1, -1, 143, 142, -1, -1, 145, -1, -1, 162, 155, 152, 151, -1, -1, 154, -1, -1, 159, 158, -1, -1, 161, -1, -1, 170, 167, 166, -1, -1, 169, -1, -1, -1]
let watchTreeFeature = [0, 5, 0, 3, 2, 2, 2, -2, -2, -2, 0, 2, -2, -2, 2, -2, -2, 0, 2, 4, -2, -2, -2, -2, 0, 3, 2, -2, -2, 0, 0, -2, -2, 2, -2, -2, -2, 0, 5, 2, 5, 0, -2, -2, 0, -2, -2, 4, 0, -2, -2, 2, -2, -2, 2, 5, 2, -2, -2, 4, -2, -2, 3, -2, 2, -2, -2, 0, 2, 0, -2, -2, 5, 2, -2, -2, 4, -2, -2, -2, 0, 2, 2, 5, 0, 0, -2, -2, -2, 0, 2, -2, -2, 0, -2, -2, 2, 0, 5, -2, -2, 5, -2, -2, 5, 3, -2, -2, 4, -2, -2, 0, 5, -2, -2, 2, 5, 0, -2, -2, 2, -2, -2, 0, -2, 2, -2, -2, 3, 2, -2, 4, 0, 2, -2, -2, 2, -2, -2, 2, 2, -2, -2, 2, -2, -2, 0, 0, 3, 2, -2, -2, 5, -2, -2, 2, 2, -2, -2, 0, -2, -2, 0, 0, 5, -2, -2, 0, -2, -2, -2]
let watchTreeThreshold = [20.873796463012695, 2.5, 7.876463890075684, 0.29999999701976776, 1.97637540102005, 1.607883632183075, 1.1392905712127686, -2.0, -2.0, -2.0, 5.21336030960083, 86.5296516418457, -2.0, -2.0, 6.104736089706421, -2.0, -2.0, 1.5664698481559753, 90.51393127441406, -0.04999999701976776, -2.0, -2.0, -2.0, -2.0, 20.68691062927246, -0.3999999910593033, 9.834368228912354, -2.0, -2.0, 19.992701530456543, 19.25938892364502, -2.0, -2.0, 21.461628913879395, -2.0, -2.0, -2.0, 6.92890191078186, 4.5, 2.0787644386291504, 3.5, 1.2384530305862427, -2.0, -2.0, 1.2384530305862427, -2.0, -2.0, -0.17499999701976776, 2.836655378341675, -2.0, -2.0, 90.51393127441406, -2.0, -2.0, 83.12623596191406, 5.5, 38.60445213317871, -2.0, -2.0, 0.125, -2.0, -2.0, -0.17499999701976776, -2.0, 106.89033126831055, -2.0, -2.0, 20.70781707763672, 7.2481725215911865, 8.843778610229492, -2.0, -2.0, 5.5, 60.59404754638672, -2.0, -2.0, 0.125, -2.0, -2.0, -2.0, 71.39035034179688, 62.40646743774414, 24.66987705230713, 2.5, 54.60985565185547, 42.12352180480957, -2.0, -2.0, -2.0, 30.757802963256836, 24.51716136932373, -2.0, -2.0, 53.63407325744629, -2.0, -2.0, 31.07211208343506, 25.01966094970703, 2.5, -2.0, -2.0, 2.5, -2.0, -2.0, 3.5, -0.17499999701976776, -2.0, -2.0, 0.45000000298023224, -2.0, -2.0, 25.513586044311523, 2.5, -2.0, -2.0, 126.40444564819336, 2.5, 49.96952247619629, -2.0, -2.0, 99.67280578613281, -2.0, -2.0, 53.44699287414551, -2.0, 139.5394287109375, -2.0, -2.0, -0.17499999701976776, 8.156513452529907, -2.0, -0.04999999701976776, 111.5471076965332, 83.23772811889648, -2.0, -2.0, 118.62454223632812, -2.0, -2.0, 83.2769660949707, 22.021109580993652, -2.0, -2.0, 83.55466842651367, -2.0, -2.0, 86.27898788452148, 82.1796875, 0.125, 72.50877334594727, -2.0, -2.0, 3.5, -2.0, -2.0, 85.88149642944336, 81.8701057434082, -2.0, -2.0, 85.32677459716797, -2.0, -2.0, 182.85733795166016, 131.10716247558594, 3.5, -2.0, -2.0, 155.4608917236328, -2.0, -2.0, -2.0]
let watchTreeValue = [-4.9471578909782, -11.280267959542147, -22.937457736723694, -25.45386330785378, -24.419516843840366, -28.3305351156094, -25.938746555537957, -27.124326808635907, -23.144164530378504, -36.977770678944744, -23.38119340885741, -22.663494170995364, -22.16723156362707, -25.450199581601858, -25.66719838871443, -32.14129700632419, -22.152694710583375, -28.27122605745206, -26.268092500443725, -23.297384616329868, -29.954551796456837, -21.53888762535295, -35.31524832933599, -39.413656468310826, -20.204361685857624, -19.692845789504567, -24.672113025907205, -27.203473407076498, -22.773592740030214, -19.257159906319398, -19.64851220090069, -19.21080446821515, -25.38248349908148, -16.352913930742343, -15.551160551836661, -17.34331516350819, -35.03832268009466, -2.537375626655959, -5.226995469245416, -7.784797019093054, -15.873235752375509, -20.31194856024443, -16.65626175931096, -23.6790285084726, -11.434522944506583, -14.902728306430475, -8.240123269450363, -5.75573850524555, -9.805011198930172, -13.246764754039141, -5.598423520463654, -5.110436083941234, -4.199797316774826, -9.774683427964304, -2.6691939193978, -1.7150174308423394, -0.011285765885708551, 0.8097577945539824, -3.884132749091803, -3.4187490957989706, -6.812853918909389, -0.4646208238325027, -7.408791887140479, -0.9397402694575136, -11.324270498206488, -9.986115968820561, -12.811108864190855, -0.007603991765596708, 0.18420630923844752, -3.7180951491226946, -6.898061280167507, 0.04004664211208813, 0.4502723177630706, 0.04779352723206222, 0.28101078154397263, -3.1395089483640493, 1.6577086893560966, -0.05350242806229751, 2.6720465010384933, -6.5640288260856465, -3.9976339018600515, -1.9859461315032945, -2.7911321192338687, -6.998794495951425, -15.706527298752226, -16.729448483693034, -15.183084739872218, -45.116269438117376, 1.6192002711825737, -0.46799489385082776, 1.2299346738915076, 1.483096901739748, -4.770010126111819, -10.952709974659758, -19.138811846822996, -1.9049131685845906, -2.099890503825736, 1.2243908717476664, -5.529038761883837, -16.44961767832669, 2.6613954254483, 2.7433993607711624, 4.152560218756995, 1.6865287172817909, -3.096680231769249, -1.6082760348811245, 1.1477020199244847, -1.949316797515935, -5.081219160953399, -2.0186748171923705, -6.360509836195327, 2.404799978534022, -9.743933397336653, -20.7334153842879, -1.501821907123219, 2.8435042393293535, 3.17693044082611, 4.628810293156194, 7.030269458120889, 3.8863745371938205, 2.0880205515785515, 1.4297475208862234, 4.117695729546554, -3.88385970851698, 3.4094151657400387, -8.989152120496895, -11.081801087538413, -6.8965031534553765, -5.858561059142672, -1.7956231012345196, -45.91800181738655, -1.4938284451732786, -7.444784143789063, -11.804562861183744, -2.500311730026947, -15.991475870204294, -2.3874408316112397, 0.7147329580448224, -4.455556691381948, -1.0191584189912242, 0.8252362644976423, -2.388513363221674, 1.133901482979157, -1.7599711904132471, -21.577142244778834, -1.5526786061625655, -7.461091786377599, -11.004993858816011, -8.578559414491536, -15.456778878938131, -1.0341823428788357, -18.394715210357603, -6.797347202583026, -4.398883613112847, -9.995298655209927, -16.11668242152601, -19.655881525000353, -8.600001741454305, -21.777717039014206, -3.065885727464356, 0.8520872684803839, -6.113198057643597, -6.2814786679802195, -6.150862889407144, -6.942619048337668, -5.480190314437534, -8.892524026941024, -2.4473830602869655, -3.45966350984965, 4.290608682114695, -26.468872889664667]
let watchTreePreviousRange = 0
let watchTreePreviousValid = false
function watchTreePredict(front2: number, valid2: number, previous6: number, left21: number, right7: number, candidate2: number): number {
    let feature: number;
    let x5 = [front2, valid2, previous6, left21, right7, candidate2]
    let node = 0
    //  Fitted depth 7; bound traversal independently of supplied arrays.
    for (let depth = 0; depth < 9; depth++) {
        feature = watchTreeFeature[node]
        if (feature < 0) {
            return watchTreeValue[node]
        }
        
        node = x5[feature] <= watchTreeThreshold[node] ? watchTreeLeft[node] : watchTreeRight[node]
        if (node < 0 || node >= watchTreeFeature.length) {
            return -1000000
        }
        
    }
    return -1000000
}

function observeWatchTree() {
    let score2: number;
    
    if (!running || remoteManual || followEnabled || followModeSelected) {
        watchTreePreviousValid = false
        return
    }
    
    let rawRange = currentDistance()
    let front3 = Math.max(0, Math.min(220, rawRange))
    let valid3 = rawRange > 0 ? 1 : 0
    if (!watchTreePreviousValid) {
        watchTreePreviousRange = front3
        watchTreePreviousValid = true
        return
    }
    
    let left22 = lastMotorLeft / 100
    let right8 = lastMotorRight / 100
    let best = 0
    let bestScore = -1000000
    let scores : number[] = []
    for (let candidate3 = 0; candidate3 < 7; candidate3++) {
        score2 = watchTreePredict(front3, valid3, watchTreePreviousRange, left22, right8, candidate3)
        scores.push(Math.round(score2 * 1000))
        if (score2 > bestScore) {
            bestScore = score2
            best = candidate3
        }
        
    }
    //  Proposed IDs: 0 forward, 1 left curve, 2 right curve, 3 pivot left,
    //  4 pivot right, 5 reverse, 6 stop. NO proposal is executed or queued.
    //  guard=1 means missing/near sonar: for display only, not a new safety rule.
    serial.writeLine("WATCHTREE," + ("" + input.runningTime()) + "," + ("" + rawRange) + "," + ("" + watchTreePreviousRange) + "," + ("" + lastMotorLeft) + "," + ("" + lastMotorRight) + "," + ("" + best) + "," + ("" + Math.round(bestScore * 1000)) + "," + ("" + (valid3 == 0 || rawRange <= STOP_CM ? 1 : 0)) + "," + scores.join(":"))
    watchTreePreviousRange = front3
}

serial.writeLine("BUILD," + AUDIO_BUILD)
serial.writeLine("WATCHTREE_MODEL,SYNTHETIC_REWARD_TREE,NO_MOTOR_AUTHORITY,USB_ONLY,NOT_PERSISTENT")
basic.forever(function on_forever17() {
    observeWatchTree()
    basic.pause(250)
})
//  v2.64: Bluetooth transport and Event phone receiver removed by user request.
//  Frozen unfinished synthetic checkpoint. PARKED WATCH ONLY; never dispatch actions.
let driveWatchW0 = [0.253064113297944, 0.06277746173984856, -8.874956e-318, 0.4214425707373011, -0.9415565086411471, -0.04224427474525322, -0.08873761727269557, -0.8831809692498649, 0.02803616363358833, 0.30425111262871535, -0.30340346475747215, 0.28905558518675156, 0.02659360961490959, -2.2934296e-316, 5.24297e-317, 0.5838015229371323, -1.99906184e-316, -0.06777824767708861, 0.14094325778868214, 0.20571742987434677, -1.012674768836902, -0.0753646618599656, -0.23071987349353992, -2.0063165993308107, 0.5350515799675467, 0.6259628302327053, -1.97917065e-316, -0.2351056514709531, 0.15034794910561536, 0.10832032374736598, 0.14505810516729525, 0.0010180962348598844, 0.21693379581414848, 0.4615848953034497, 0.2433072684019518, 0.4012345822074278, 0.03167572488351918, 2.77018833e-316, 1.80576918e-316, -0.457528185148263, -3.0263364e-316, -0.33684581121978696, -0.02443492368585831, 0.12694786135197062, 0.14864595737650824, 0.5064220321205061, -0.22366006985489748, 0.3235503852634908, 0.1059876001034681, 0.09373118212080446, -9.2837203e-317, 0.250484868926179, 0.03283199772237033, 0.06638679283409639, -0.14623287402947968, 0.593908474129177, 0.38612669203320543, 0.28845717085995737, 0.012956994511255752, 0.1656522201953251, -0.7445183987432313, 6.9001766e-317, -8.5218923e-317, 0.21611190056574156, 6.836055e-318, 0.13910162835479953, 0.11440210316300899, -0.45778355003398735, -0.7214030972570911, 0.03230714013037256, -0.10444197506710459, -0.36397119307768044, -0.13471485200043548, -0.47702628541855, 2.2616473e-317, -0.5025117824799987, -0.21598953002817298, 0.3013668562129337, 0.2569465695269491, -0.38222318571698705, 0.39830403673682324, 0.20058256036765296, 0.19958569034903617, 0.16118688335284542, -0.6044638006717223, 2.91528143e-316, 3.2395524e-317, -0.5176402656530493, -3.832933e-317, 0.058383306588858194, -0.5716602653225424, -0.27970750199932987, -0.08943317944777322, -0.27889720682100394, -0.24362027476800843, -0.004985091660340012, 0.15248178221222353, -0.32802160396596536, 2.59787133e-316, -0.10058762459467592, -0.1932477924807868, 0.11875207649957671, 0.07105919398759629, -0.32360250978765104, -0.3275038435386113, 0.17422790278953929, 0.8257514633762291, -0.030520594462217818, 0.20051813823905548, -1.0334346e-317, 1.3458229e-316, -0.054266441848301865, -1.7821244e-316, -0.03502626441086878, -0.1722959359004194, -0.04199896504191587, 0.5899526949785287, -0.2704905537589694, -0.15585966398533052, -0.02406210548198867, -0.045745012743004854, -0.5637392093806299, 7.4737705e-317, 0.28864420715048855, 0.11223458488643846, 0.38367182706183395, 0.3629128853967631, 0.22955148517288282, -0.005239071522838713, 0.061349288079911135, -0.28499977584753455, -0.5297124198804466, -0.030901123014918635, -6.9119482e-317, 2.15190406e-316, 0.21700069011829, -4.313574e-317, -0.3200024843249601, 0.05286809137756856, 0.46703931436379087, -0.04647101344838967, 0.6093444697299155, 0.5755712297003714, 0.11902548794594682, 0.3426805930862391, -0.17822473226946972, -5.9763317e-317, 0.7364700738907607, -0.16482141575943418, 0.314148757640717, 0.8121509999003945, -0.11156067191204506, 0.17368112266128027, -0.39926388295813003, 0.708567026315899, -0.02770863621498251, -0.4721938043551373, -2.20827724e-316, 1.7785622e-316, -0.31706145107857764, 2.71700384e-316, -0.1644629237704034, 0.17923940675341934, -0.5837773807468429, -0.24841087467384762, -0.39728890962256214, 0.36598005929779387, 0.30555629559415337, 0.09655056480490873, -0.2560239896484443, 6.2780843e-317, -0.25186772949674074, -0.07916415650353731, 0.22017556635097754, 0.03986006093441911, -0.518716758261091, -0.02912572541742147, 0.30643632705566576, 0.3713263823134191, 0.22136985369595497, 0.5913472443079147, -1.530376e-317, -1.0823997e-316, 0.02593263335974313, 7.9281953e-317, -0.04966267345793376, 0.3642856879687765, -0.0646379677182157, -0.15899688106959511, -0.09219314605117233, 0.3476739020082276, 0.0033872222483181066]
let driveWatchB0 = [-0.21476112537772826, -0.023687263787007133, -0.2615872981511548, 0.09046014891481412, 0.243413872070471, 0.08696366252149759, 0.4148094834871251, 0.14507731998166484, 0.22212989315771445, 0.06563007463295059, 0.26322153082196004, 0.11408913314060479, 0.15838843078049283, -0.2929094862089308, -0.3974794560610296, 0.3538535626234418, -0.3852432146629543, 0.6030377615877892, -0.1648142091540384, 0.2562694416935398, 0.06547031381942675, -0.10920625612520674, 0.36229474701779285, -0.0016845820873044846]
let driveWatchW1 = [-0.24767836086484737, -0.21092457272402493, -0.4454788380239183, -0.09171710642361078, 2.4282777e-316, 2.5896115e-317, -0.3068631342966908, -0.41438553149002555, -0.20752615048823647, 0.2899961285997525, -0.30423157231406567, 0.138935773570464, 0.027413799599253164, 0.08813386764565764, -0.08541879248269565, -0.11788770022875773, -2.842788e-316, -3.5115824e-317, -0.9501553989691642, -0.24394186015117986, -0.5448427478376887, -0.3107977614988793, 0.5608324007350753, -0.7155676087108211, 3.636286e-317, 8.58197e-317, 2.80544856e-316, 1.46697527e-316, -2.182171e-317, -2.5262922e-316, -2.28626175e-316, 3.2380806e-317, -2.47749e-318, 2.45833973e-316, -1.45500944e-316, -1.3355839e-316, -0.064774734146853, 0.30419883699325745, 0.40445126472126375, -0.5216342005531214, -1.57500104e-316, -1.18450164e-316, -0.32823028858882125, -0.2519130498063567, 0.4179495963455685, 0.03331370185398624, -0.09103541835194082, 0.49637603193466523, -0.6742610542229462, -0.1394436159994523, 0.19600261265658028, 0.8728564715761878, 7.031705e-318, 2.9770818e-316, 0.026528505522575883, 0.31868771850919886, 0.40029938931560577, -0.1948215312932912, -0.5614693819454831, -0.005231051346269449, 0.1340884809185502, 0.39736846974618323, -0.17134985681940054, 0.5580670533902102, 2.1997404e-316, 1.0597663e-316, -0.07866762931747344, 0.0787520152298049, 0.4218372493582674, 0.24120801857966187, 0.3139020939423346, 0.5009285330072327, 0.2361657221011293, -0.1485403908789424, 0.06559719754122981, 0.18941945386852568, -2.38267338e-316, 5.3986054e-317, 0.257921354520473, 0.320872104922635, 0.48875648000534455, 0.3529740139040301, -0.15917441471280647, 0.44963373032348697, -0.8647343287507391, -0.17404847334021106, 0.20735414600602453, 0.14449710679093733, 1.574054e-317, 1.59524133e-316, 0.3907350310876002, 0.4345764438996516, 0.912065293667348, -0.8079849272002474, -0.7438245810664149, -0.025545160428105212, -0.031314063642205264, -0.2824481823251238, 0.0370050757770378, 0.32971397448454065, 2.03455097e-316, -7.974495e-317, 0.039792298500582544, -0.2343771543781997, -0.18870974315215938, -0.25897322137175877, -0.31430758246475965, 0.27707736694354285, -0.16104534064147666, 0.1369865228844299, -0.5591307286713899, 0.09489483235295172, -8.45668e-318, -1.2565636e-316, 0.11079898186186435, -0.12838541597169048, -0.12478042864823798, -0.3514610717560103, 0.534641546585624, -0.22565195485697642, -0.05536020414545507, 0.16415251589976493, -0.15509887476131543, 0.5663621214636642, -1.50036274e-316, 1.44987057e-316, -0.12963216872092187, 0.11710756041382722, 0.375776772062732, 0.23603723650417682, 0.0810947501811441, 0.28964251432531035, -0.15614856946184952, 0.10370737183519384, -0.4237207731186881, 0.0017779259474923232, -6.795365e-317, 1.9001641e-316, -0.41058348795119093, -0.14555876640530827, -0.47224854115384185, 0.07743756664789479, -0.020871879317267698, -0.30983957440159443, -0.08777121780625817, -0.48439799589837196, 0.6233658810281073, 0.6978479873044109, 1.367125e-317, -1.52591246e-316, 0.2841520020315825, 0.5171390003304139, -0.08035338608710937, -0.9008822748284793, -0.684955843683361, -0.7843458889208913, 1.62178353e-316, 6.9290143e-317, -2.91146393e-316, 5.569476e-317, 8.579094e-318, -1.185958e-316, -1.51117236e-316, 2.47919725e-316, 1.2949593e-316, -2.9840148e-316, 2.49179316e-316, -8.6211155e-317, -5.366988e-317, 1.5741217e-316, -6.7827437e-317, 1.1724425e-316, 1.935824e-316, 9.9357743e-317, 1.33944606e-316, 2.5178201e-316, -1.9637013e-316, -2.8386439e-316, -2.069527e-318, 3.347117e-317, 0.8567024886019358, 0.07373888978212753, 0.6990374366734364, -0.9638890599178773, -2.15539814e-316, 9.709605e-317, 0.5754680319655191, 0.37461909398870075, -0.2538892149184972, 0.49641853412052034, 0.8492970515487358, 0.3020878749397887, -1.13632905e-316, 1.0514936e-316, -1.9708427e-316, 1.95964977e-316, 1.56635203e-316, -1.89358e-317, -2.04683186e-316, 4.776831e-317, -1.26556585e-316, -6.5656616e-317, -2.45411635e-316, 1.1777436e-316, 1.1583389939232023, 0.45219520319633344, 0.9852627661207851, -0.5309892877431794, 5.14566e-317, -8.3639e-319, -0.9063873399641386, 0.49502548765454363, -0.012377498628698974, 0.3482498022390208, 0.4929747208170999, -0.6088516401933983, -0.4684250834014144, -0.15181519107044125, -0.5478236105214179, 0.010037530278379744, 5.0308e-319, 6.4555413e-317, 0.6720154833915286, -0.24552624798871445, 0.7468775507453124, -0.29904855547339837, -0.5601606786803802, 0.3341618042199501, 0.4680266792482616, 0.29278569147515165, 0.28847162843372637, -0.6106594404246247, -1.7925224e-316, -6.3517114e-317, 0.40893750502938947, 0.13819728303389192, -0.22569276256053136, 0.026178908117633688, 0.1959451757750942, -0.025926834847972324, -0.7420168136134193, -1.0656769484292845, 0.3654545370802201, 0.8955497042338647, 1.53447956e-316, 2.2297593e-317, 0.6632003842138391, 0.4441017913827288, -0.8433869349372956, -1.1855720059964452, -0.7446895407765731, -0.5772159526313612, 0.34486023161215823, -0.5240832658154905, -0.6222918036806179, 0.046169517956042315, -2.84272596e-316, 1.9060951e-316, 0.6290814355464347, -0.36484964571247974, 0.2251626635666664, -0.16259076778258738, 0.27331664795549315, 0.16215640031999978, 0.012157111398269409, 0.3957715505543083, 0.5215281135019885, -0.08450619789310392, 8.039173e-317, 6.400242e-317, 0.07234548090531313, -0.23926253166737388, 0.17843124210268355, 0.5334442406909251, 0.12817425351244466, 0.24163566410548637, -2.0046759344780223, -1.1011490071497845, 0.6157457717015854, -0.011214515377125237, -1.39240757e-316, -2.99855604e-316, 1.088198375269403, 0.24566983054923403, -1.4709896271130745, -0.8310382538294978, -0.9299021945687175, -0.3810336983481617]
let driveWatchB1 = [0.3745328006042482, 0.47160981231218085, 0.4885425085983137, -3.164290344944751e-05, -0.3506685160885821, -0.11828522042418145, 0.14529705926949032, 0.39757384203917184, 0.3632194250546236, 0.23211441659498358, 0.34447647874114634, 0.28347715058715367]
let driveWatchW2 = [0.9807542021107007, -0.6805398768320382, -0.026150542306042447, -1.4271556362477678, -0.7733517495701765, 0.012232138750152102, 1.2415942903314892, 0.30882170893809213, -0.05390190339439997, -0.28565632502819355, -0.9077194340137046, 0.19041545790123887, -0.19059517037592955, -0.21695935738648375, 1.7923821005709648, -1.3841043523522267, -0.7750714534641789, -0.2983797813728854, -0.05679969324534095, -1.0032465126381247, -0.7887373647120708, 0.22836613274871848, 0.3563520137484321, 0.43927103375938303, 0.7487863161926127, 0.686493424456942, -0.5458033953607243, -0.7390043571543904, 2.548673e-317, 2.17388415e-316, -2.177915e-318, -3.016229e-317, -1.6924798e-316, 1.5625532e-316, -1.62755757e-316, 2.5021743e-316, 2.65589993e-316, 1.5103532e-316, 2.1935156e-316, 4.8467405e-317, 1.40804065e-316, -2.3225152e-316, -0.5937135708798523, 0.6041964144461837, -0.7473258219933331, 0.647583505002625, -0.09238342625488698, 0.6386117941229152, -1.481614129693636, 0.49768769947325997, -0.4156771673377155, -0.5416475902907021, 0.21089512900229, 0.33451878166946947, 0.007593272102063215, 0.07586737243559492, 0.3449758419799247, -0.08060436620086789, 0.552668453202682, 0.03933247821927442, -0.5310049053998648, 0.1869071513168122, -1.2703237356337862, 0.36627524457007316, 0.13744599950083278, -0.37498600717611363, -0.7224335321543226, -0.3810215860948735, -1.0236669966123175, 0.07690219477980233, -0.2223199821005973, -0.3652162059785871, -0.19904189920797347, -1.2232098548249746, -0.4282673528242053, -0.2861874583249991, 0.2708195444575266, -0.1347846001560783, 0.25308907902721717, -0.03708441534826745, 0.04044859025521443, -0.5803375473146342, -0.5648795944092558, -0.4915438816286342]
let driveWatchB2 = [-0.16861988865918232, -0.34455733130493066, -0.3502181933765236, 0.40655831110803403, 0.36950980151757074, -0.7330901139251739, -0.3062303078021368]
let driveWatchPrevious = -1
let driveWatchLastAt = -1000
function driveWatchLayer(values: number[], weights: number[], biases: number[], outputs: number, relu: boolean): number[] {
    let total: number;
    let result : number[] = []
    for (let column = 0; column < outputs; column++) {
        total = biases[column]
        for (let row = 0; row < values.length; row++) {
            total += values[row] * weights[row * outputs + column]
        }
        result.push(relu ? Math.max(0, total) : total)
    }
    return result
}

function observePipDriveCheckpoint() {
    
    //  Keep experimental compute out of all active run/countdown/recovery paths.
    if (!logoControlsAllowed() || startRequested || dockRequested || learnRequested || comeRequested || flashBusy) {
        driveWatchPrevious = -1
        return
    }
    
    let now = input.runningTime()
    if (now - driveWatchLastAt < 1000) {
        return
    }
    
    driveWatchLastAt = now
    let front = currentDistance()
    if (front <= 0) {
        driveWatchPrevious = -1
        return
    }
    
    if (driveWatchPrevious < 0) {
        driveWatchPrevious = front
        return
    }
    
    //  Parked inputs only: no previous movement actions, so command fractions0.
    let values = [Math.min(220, front) / 220, 1, Math.min(220, driveWatchPrevious) / 220, 0, 0, 0, 0, 0]
    driveWatchPrevious = front
    let first = driveWatchLayer(values, driveWatchW0, driveWatchB0, 24, true)
    let second = driveWatchLayer(first, driveWatchW1, driveWatchB1, 12, true)
    let logits = driveWatchLayer(second, driveWatchW2, driveWatchB2, 7, false)
    let best = 0
    for (let index = 1; index < 7; index++) {
        if (logits[index] > logits[best]) {
            best = index
        }
        
    }
    //  Reporting only. Does not call setWheels or any navigation action.
    serial.writeLine("PIPDRIVE,CHECKPOINT_UNEVALUATED,PARKED_ONLY,NO_AUTHORITY," + ("" + best))
}

basic.forever(function on_forever19() {
    observePipDriveCheckpoint()
    basic.pause(250)
})
//  PIP1 browser control. Uses the established encrypted/bonded BLE stack;
//  protocol epoch is a cancellation tag, NOT authentication or encryption.
let browserHelloReady = false
let browserSession = false
let browserEpoch = 0
let browserLastPacketAt = -1000
let browserArmRequested = false
let browserArmEpoch = -1
let browserArmUntil = -1
let BROWSER_LEASE_MS = 600
let browserSpeedRequested = 0
let browserSpeedEpoch = -1
function browserAccessoryAllowed(): boolean {
    if (!bleConnected || !browserHelloReady || running || startupPending || startupWarning || startupScanning) {
        return false
    }
    
    if (remoteManual) {
        return browserSession && browserEpoch == controlEpoch && input.runningTime() - browserLastPacketAt < BROWSER_LEASE_MS
    }
    
    return !browserSession && logoControlsAllowed()
}

function browserAccessoryLine(fields: string[]) {
    
    if (fields.length < 3 || fields[0] != "P1" || fields[2] != "" + controlEpoch || !browserAccessoryAllowed()) {
        return
    }
    
    if (fields.length != 4 || remoteDirection != "" || lastMotorLeft != 0 || lastMotorRight != 0) {
        return
    }
    
    for (let settingIndex = 0; settingIndex < 5; settingIndex++) {
        if (fields[3] == "" + (fields[1] == "V" ? speedPowers[settingIndex] : settingIndex)) {
            if (fields[1] == "V") {
                browserSpeedRequested = settingIndex + 1
                browserSpeedEpoch = controlEpoch
            } else if (settingIndex < 3) {
                if (fields[1] == "J") {
                    headlightPreference = settingIndex
                }
                
            }
            
            return
        }
        
    }
}

function browserSpeedStep() {
    
    let powerRequest = browserSpeedRequested
    let requestEpoch = browserSpeedEpoch
    browserSpeedRequested = 0
    if (powerRequest <= 0 || requestEpoch != controlEpoch || !browserAccessoryAllowed() || remoteDirection != "" || lastMotorLeft != 0 || lastMotorRight != 0) {
        return
    }
    
    //  Settings only: never calls a motion helper or arms any mode.
    speedLevel = powerRequest
    driveSpeed = speedPowers[speedLevel - 1]
    adaptiveForwardPower = Math.min(adaptiveForwardPower, driveSpeed)
    markSettingsChanged()
}

function browserHandleLine(line: string) {
    let entryEpoch: number;
    let signal: any;
    let pressurePercent: number;
    let steering: number;
    
    //  Short complete ASCII messages only. Invalid messages never renew leases.
    if (line == "P1,X") {
        bleStopAll()
        return
    }
    
    if (!bleConnected || line.length > 32) {
        return
    }
    
    if (line == "P1,H") {
        browserHelloReady = true
        return
    }
    
    if (!browserHelloReady) {
        return
    }
    
    if (line == "P1,Q") {
        return
    }
    
    //  This HEX accepts only explicit browser RC arming.
    if (line == "P1,A" || line == "P1,Q") {
        if (running || remoteManual || startupPending || startupWarning || startupScanning || browserSession || browserAutoMode) {
            return
        }
        
        if (line == "P1,Q") {
            entryEpoch = controlEpoch
            bleStopAll()
            if (controlEpoch != entryEpoch + 1) {
                return
            }
            
            autonomousEnabled = true
            sadContinuous = true
            followModeSelected = false
            browserAutoMode = true
            browserLastPacketAt = input.runningTime()
            startupPending = true
        } else {
            browserArmRequested = true
            browserArmEpoch = controlEpoch
        }
        
        return
    }
    
    let fields = _py.py_string_split(line, ",")
    if (fields.length == 4 && fields[0] == "P1" && fields[1] == "I" && fields[2] == "" + controlEpoch) {
        if (fields[3] == "1" || fields[3] == "2") {
            signal = fields[3] == "1" ? 1 : 2
            browserSignal = browserSignal == signal ? 0 : signal
        }
        
        return
    }
    
    if (fields.length >= 2 && (fields[1] == "V" || fields[1] == "J" || fields[1] == "U")) {
        browserAccessoryLine(fields)
        return
    }
    
    if (fields.length < 3 || fields[0] != "P1" || !(browserSession || browserAutoMode) || fields[2] != "" + controlEpoch || !browserAutoMode && browserEpoch != controlEpoch) {
        return
    }
    
    if (input.runningTime() - browserLastPacketAt >= BROWSER_LEASE_MS) {
        bleStopAll()
        return
    }
    
    if (fields.length == 3 && fields[1] == "K") {
        browserLastPacketAt = input.runningTime()
        return
    }
    
    if (browserAutoMode) {
        return
    }
    
    if (fields.length == 3 && fields[1] == "S") {
        browserLastPacketAt = input.runningTime()
        if (remoteManual) {
            //  Key release is an immediate zero, not the legacy coast/brake path.
            remoteHalt("REMOTE_READY", false)
        }
        
        return
    }
    
    if ((fields.length == 4 || fields.length == 5) && (fields[1].length == 1 && "FBLR".indexOf(fields[1]) >= 0)) {
        pressurePercent = parseFloat(fields[3])
        if (!(pressurePercent >= 1 && pressurePercent <= 100)) {
            return
        }
        
        steering = fields.length == 4 ? 0 : parseFloat(fields[4])
        if (!(steering >= -90 && steering <= 90) || steering != 0 && fields[1] != "F" && fields[1] != "B") {
            return
        }
        
        if (remoteManual) {
            browserLastPacketAt = input.runningTime()
            remoteSteering = steering
            remotePressurePercent = pressurePercent
            remoteCommand(fields[1])
        }
        
        return
    }
    
}

function browserControlStep() {
    let requestedEpoch: number;
    let entryEpoch: number;
    
    if (browserAutoMode) {
        //  AUTO keeps all native obstacle/scan rules, plus the browser lease.
        //  Navigation may change controlEpoch; keepalives use current telemetry.
        if (!bleConnected || input.runningTime() - browserLastPacketAt >= BROWSER_LEASE_MS || !(running || startupPending || startupWarning || startupScanning || closeSearchPending || obstacleRecoveryRequested || hazardEscapePending)) {
            bleStopAll()
        }
        
        return
    }
    
    if (browserArmRequested) {
        requestedEpoch = browserArmEpoch
        browserArmRequested = false
        if (!bleConnected || !browserHelloReady || requestedEpoch != controlEpoch || running || remoteManual || startupPending || startupWarning || startupScanning || browserSession) {
            return
        }
        
        entryEpoch = controlEpoch
        bleStopAll()
        if (!bleConnected || !browserHelloReady || controlEpoch != entryEpoch + 1) {
            return
        }
        
        browserEpoch = controlEpoch
        browserSession = true
        browserLastPacketAt = input.runningTime()
        manualStartRequested = false
        startupPending = false
        browserArmUntil = input.runningTime() + 5000
        stopReason = "BROWSER_STATIONARY_COUNTDOWN"
    }
    
    if (browserSession) {
        if (running || startupPending || startupWarning || startupScanning) {
            bleStopAll()
            return
        }
        
        if (!bleConnected || browserEpoch != controlEpoch || input.runningTime() - browserLastPacketAt >= BROWSER_LEASE_MS) {
            bleStopAll()
            return
        }
        
        if (!remoteManual && input.runningTime() >= browserArmUntil) {
            if (input.runningTime() - sonarUpdatedAt > 200) {
                bleStopAll()
                stopReason = "BROWSER_ARM_SAMPLER_STALE"
                return
            }
            
            remoteManual = true
            //  No direction is retained across arming; a new press is required.
            remoteNeedsRelease = false
            stopReason = "REMOTE_READY"
            setWheels(0, 0)
        }
        
    }
    
}

function browserMode(): string {
    if (browserSession && !remoteManual) {
        return "C"
    }
    
    if (startupPending || startupWarning) {
        return "C"
    }
    
    if (startupScanning) {
        return "G"
    }
    
    if (browserAutoMode) {
        return "A"
    }
    
    if (browserSession && remoteManual) {
        if (remoteNeedsRelease) {
            return "L"
        }
        
        if (remoteDirection != "") {
            return "M"
        }
        
        return "R"
    }
    
    if (running) {
        return "A"
    }
    
    return "S"
}

function browserTelemetryLine() {
    return "T,2726," + ("" + controlEpoch) + "," + browserMode() + "," + ("" + currentDistance()) + "," + ("" + lastMotorLeft) + "," + ("" + lastMotorRight) + "," + ("" + driveSpeed) + "," + ("" + headlightPreference * 3)
}

bluetooth.startUartService()
bluetooth.onBluetoothConnected(function on_browser_connected() {
    
    bleConnected = true
    browserHelloReady = false
    bleStopAll()
})
bluetooth.onBluetoothDisconnected(function on_browser_disconnected() {
    
    bleConnected = false
    browserHelloReady = false
    bleStopAll()
})
bluetooth.onUartDataReceived(serial.delimiters(Delimiters.NewLine), function on_browser_uart() {
    let line = bluetooth.uartReadUntil(serial.delimiters(Delimiters.NewLine))
    browserHandleLine(line)
})
basic.forever(function browser_control_worker() {
    browserControlStep()
    browserSpeedStep()
    basic.pause(20)
})
basic.forever(function browser_telemetry_worker() {
    if (bleConnected && browserHelloReady) {
        //  Only this background fiber transmits; no BLE write in a motor path.
        bluetooth.uartWriteString(browserTelemetryLine() + "\n")
    }
    
    basic.pause(200)
})
