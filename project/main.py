# PipMind v2.72.6 MakeCode Python — bug fixes; hardware unverified.
# TPBot-only release; speed preference saving and browser cleanup retained.
# Python conversion and bridge-native compilation are separate from direct CLI Python build.
# Core, datalogger and browser BLE UART required; microphone not sampled.
# v2.26 EXPERIMENT: 10cm distance gates throughout obstacle clearance.
# HIGHER COLLISION RISK. No side/rear clearance or guaranteed stopping gap.
# Sensor validity, target acquisition ranges and non-distance recovery limits remain.
# PipMind v2.72.6 - micro:bit V2 + standard ELECFREAKS TPBot (V1 protocol; not Edu/Pro).
# Explicit start: 5-second countdown, one scan, then movement. No boot auto-start.
# A start/stop; A+B stop/cancel; B shows fixed AUTO level 5; other modes cycle;
# Stopped logo: short release selects personality; >=1200ms release toggles quiet mode.
# Blocked escape: up to TWENTY actual short reverse bursts with checked turns.
# Show route letter, then wait 750ms before an eligible retry; retain 200ms pre-reverse checks.
# Experimental WATCH collector remains UNTRAINED / NO_CONTROL. Existing AI remains active.
# Compass removed: recovery uses existing bounded sonar/timed route checks.
# After twenty failed attempts: stopped + flashing ORANGE hazards; no twenty-first try.
# Missing sonar, <=10cm emergencies, user stops and unsafe turns stop earlier.
# Rear/side/cliff space is NOT sensed. Supervise on a clear, enclosed floor.
# Following gap remains 10cm / restart 18cm. These are not stopping guarantees.
# CYAN = active AI assistance; PURPLE = following; BLUE = routine recovery.
# No trained model installed; early warning is a sonar-trend rule.
# Sensors/scan logs buffer in RAM while moving and flush when safely parked.
# Stop and wait for pending logs to save before power-off; flash is finite.
# Standard TPBot V1 protocol subset (no external extension dependency):
# TPBot V1 protocol reference: reference/tpbot-official/V1.ts (MIT).
# Speaker disabled; horn removed.
# Microphone remains unused.
music.set_volume(0)
music.set_built_in_speaker_enabled(False)

class RGBLights(Enum):
    RGB_R = 0
    RGB_L = 1
    UNUSED = 2
    ALL = 3
class SonarUnit(Enum):
    Centimeters = 0
    Inches = 1
def tpbot_motors(left: number, right: number):
    global wheelDriverCalls, wheelDriverAt, wheelDriverLeft, wheelDriverRight
    # Standard TPBot V1 four-byte motor protocol; locally buffered safe subset.
    # Keep rounding/clamping and all existing caller safety interlocks.
    boundedLeft = Math.round(max(-100, min(100, left)))
    boundedRight = Math.round(max(-100, min(100, right)))
    tpBot.motors(boundedLeft, boundedRight)
    # Returned driver calls, not I2C acknowledgments or measured wheel motion.
    wheelDriverCalls += 1
    wheelDriverAt = input.running_time()
    wheelDriverLeft = boundedLeft
    wheelDriverRight = boundedRight
def tpbot_singleheadlights(which: number, red: number, green: number, blue: number):
    # Standard TPBot headlights are one RGB group, not independent sides.
    command2 = bytearray(4)
    command2[0] = 0x20
    command2[1] = Math.round(max(0, min(255, red)))
    command2[2] = Math.round(max(0, min(255, green)))
    command2[3] = Math.round(max(0, min(255, blue)))
    pins.i2c_write_buffer(0x10, command2)
def tpbot_ultrasonic(unit: number, maximumCm: number = 250):
    # Official standard TPBot wiring: P16 trigger, P15 echo. P15 is INPUT only.
    pins.set_pull(DigitalPin.P16, PinPullMode.PULL_NONE)
    pins.digital_write_pin(DigitalPin.P16, 0)
    control.wait_micros(2)
    pins.digital_write_pin(DigitalPin.P16, 1)
    control.wait_micros(10)
    pins.digital_write_pin(DigitalPin.P16, 0)
    duration = pins.pulse_in(DigitalPin.P15, PulseValue.HIGH, Math.round(maximumCm * 58))
    if duration <= 0:
        return 0
    return Math.idiv(duration, 148 if unit == SonarUnit.Inches else 58)
# PIP - REVIEWED CONTROL + EXPRESSIONS (micro:bit V2, STANDARD TPBOT)
# Browser BLE UART transport; physical stop/interlocks retained.
wheelDriverCalls = 0
wheelDriverAt = -1
wheelDriverLeft = 0
wheelDriverRight = 0
tpbot_motors(0, 0)
# Core/datalogger plus hardware RGB support; all local safety controls retained.
# No reliable motor-speed, heading, lift, rear-obstacle or cliff measurement.
# CALIBRATE THESE with the wheels on your chosen floor:
# Inherited estimates only; NOT calibrated to TPBot distance or turn angle.
FORWARD_MS = 650
# Inherited time estimate only: check and calibrate TPBot turns before AUTO.
RIGHT_TURN_MS = 230
CALIBRATION_SPEED = 30
# Short-lived navigation memory, not localisation or wheel-jam detection.
# Automatic choices never restart a user stop or a latched safety fault.
# Sonar profile is a weak, powered-session hint, never object identity.
hazardEscapePending = False
closeSearchPending = False
closeSearchBusy = False
closeSearchSince = -1
closeClearSince = -1
MAX_C_SEARCH_TURNS = 8
hazardEscapeSince = -1
ROUTE_RETRY_MS = 750
MAX_ESCAPE_ATTEMPTS = 20
escapeAttemptCount = 0
escapeAttemptActive = False
# Microphone disabled in v1.6: no sound-level calls or audio logging.
pendingEscapeRows: List[str] = []
droppedEscapeRows = 0
nextEscapeEventId = 1
clearEscapeEvidenceRange = 0
hazardEscapeUsed = False
targetProfile: List[number] = []
targetProfileBank: List[number] = []
MAX_TARGET_VIEWS = 8
# Each outcome is front range, side (1=left), result (1=clear), time, heading.
# Heading is compass start heading when known, else -1 (wildcard).
# This is range+heading-context memory, not a location or a map.
exitChoiceMemory: List[number] = []
# v2.22: heading context for the current scan, verified-pivot flag, and
# heading of the last checked exit (for progress-attributed blame).
scanContextHeading = -1
lastPivotWeak = False
lastCheckedExitHeading = -1
# v2.22: sudden-drop confirmation candidate (2 consecutive pings required).
suddenDropAt = -1
suddenDropRange = 0
MAX_EXIT_CHOICES = 24
lastCheckedExitRange = 0
lastCheckedExitLeft = False
lastCheckedExitAt = -30000
gentleAvoidRequested = False
detourResumeFollow = False
lastDetourAt = -30000
recentDetours = 0
detourCruiseUntil = 0
BYPASS_CLEAR_CM = 10
BYPASS_POWER = 25
BYPASS_STEP_MS = 350
MAX_BYPASS_STEPS = 6
# Requested power only: no encoders or trustworthy speed measurement.
# Normal AUTO uses its fixed logical ceiling; range caps still apply; TPBot begins with neutral wheel trim.
# Legacy adaptive paths are retained solely for regression comparisons; no UI/BLE toggle.
# Normal AUTO retains cautiousAutoPower range caps above the 10cm stop boundary.
# Legacy policy switch retained only for explicit historical regression tests.
# Production-only autonomous motion improvements. No phone/BLE toggle.
# Production S.A.D.: checked-route continuation has no timed motor-off bursts.
lastUsbIdentityAt = -10000
# Fixed logical normal-AUTO ceiling; not guaranteed full power or measured speed.
# Physical/safety stops and bounded manoeuvres remain exceptions. No UI toggle.
fullPowerAutoForward = True
# Prevent repeated move/search loops without discarding real sonar hazards.
boundedSadRechecks = True
sadRecheckEpisodes = 0
sadStuckCooldownUntil = 0
sadCruiseEvidenceSince = -1
sadCruiseEvidenceRange = 0
sadCruiseEvidenceSequence = -1
SAD_RECHECK_LIMIT = 2
SAD_STUCK_RECHECK_COOLDOWN_MS = 10000
continuousSadRoutes = True
autonomousDriveSmoothing = True
fiveCmForwardPolicy = True
userSpeedControl = True
nextUserCruiseIncreaseAt = 0
adaptiveForwardPower = 25
adaptiveMovingMs = 0
adaptiveSamples = 0
adaptiveAnchorRange = -1
adaptiveEvidenceSince = -1
adaptiveLastTick = -1
adaptiveLastDriveAt = -1
adaptiveLastRange = -1
adaptiveLastIncreaseAt = -1000
adaptiveUncertainUntil = 0
adaptiveFailureUntil = 0
rapidReblockUntil = 0
rapidReblockCount = 0
bypassMoveIssued = False
bypassActive = False
bypassSteps = 0
bypassStartedAt = -1
bypassContextRange = 0
bypassReplanContext = 0
queuedExitReason = ""
autonomousEnabled = True
# S.A.D. is continuous live-sonar exploring, not a measured-distance route.
sadContinuous = True
sadCruisePrime = False
autoWatching = False
nextAutoWatchAt = 12000
autoWatchDeadline = 0
autoLastTargetAt = 0
autoCloseSince = -1
stallScanOnlyRequested = False
stallWatchStartedAt = -1
# Bounded shared-sonar trend. Snapshots survive stop/reset for logging.
progressRanges: List[number] = []
progressTimes: List[number] = []
progressLastPower = -101
progressEvidenceAt = -1
progressEvidenceCount = 0
progressEvidenceSpan = 0
progressEvidenceDelta10 = 0
progressEvidenceRate10 = 0
compassCheckAt = -1
compassReject = "DISABLED"
compassRawField10 = -1
compassRawHeading10 = -1
compassRawSample = 0
stallWatchRange = 0
stallWatchSamples = 0
stallWatchSequence = -1
stallWatchUpdatedAt = -1
recentExitFailures = 0
lastExitTroubleAt = -30000
clearCruiseSince = -1
nextFollowAccelerationAt = 0
motorPowerDisplayUntil = 0
# B chooses a forward-power ceiling, not a measured wheel speed.
# 0 off, 1 dim, 2 normal; genuine hazards override
savedSpeedLevel = 3
settingsDirty = False
settingsChangedAt = -1
settingsRestored = False
speedLevel = 3
speedPowers = [20, 35, 50, 75, 100]
driveSpeed = 50
showMph = False
# Legacy neural weights removed in v2.23. No neural driving proposals.
# A logical Sensors log, sharing append-only datalogger flash with scan rows.
pendingSensorRows: List[str] = []
nextSensorRecordId = 1
droppedSensorRows = 0
sensorExportActive = False
sensorExportRow = 1
sensorExportEnd = 1
# Separate experimental observer: NO new weights, predictions or action labels.
# These records are observations only, not examples with verified safe actions.
# Compass is navigation feedback, NOT a newly trained AI model.
failedDirectionMemoryEnabled = True
FAILED_DIRECTION_TTL_MS = 30000
# At most eight (range, side, heading-or--1, time) observations, RAM only.
failedDirections: List[number] = []
compassChoiceAttempted = False
compassChoiceRange = 0
compassChoiceLeft = False
pendingStopRows: List[str] = []
recentStopRows: List[str] = []
droppedStopRows = 0
nextStopId = 1
compassEscapeEnabled = False
compassPreparing = False
compassReady = False
compassTurnBusy = False
compassStartHeading = -1
compassTargetHeading = -1
compassLastHeading = -1
compassLastField = 0
COMPASS_TURN_POWER = 100
COMPASS_PULSE_MS = 140
COMPASS_MAX_PULSES = 16
COMPASS_DEADLINE_MS = 10000
COMPASS_TOLERANCE_DEG = 15
watchExportActive = False
watchExportRow = 1
watchExportEnd = 1
# Look-ahead is a separate sonar trend heuristic, not a future-trained NN.
# Public brain identity; separate from the neural weight-set identifier.
AI_NAME = "PipMind"
AI_VERSION = "2.72.6"
# Build identification; no Bluetooth Event transport in this build.
AUDIO_BUILD = "266-pip-drive-checkpoint-watch-only"
pendingDecisionRows: List[str] = []
nextDecisionId = 1
droppedDecisionRows = 0
lastDecisionPollAt = -1000
lastDecisionKey = ""
decisionBootQueued = False
personalitySelectedByLogo = False
personalityFeedbackUntil = 0
autonomyRunSince = -1
autonomyFaceNextAt = 0
eventDeferredCommands: List[number] = []
drivingToneHz = 0
lastBLEAdvertiseRequestAt = -2000
eventControlActive = False
earlyRiskCooldownUntil = 0
earlyRiskWindows = 0
earlyRiskSince = -1
earlyRiskUpdatedAt = -1
earlyRiskRange = 0
earlyClosingRate = 0
earlyTimeToPathMs = 0
earlyCautionUntil = 0
earlyCautionPower = 30
earlyScanRequested = False
# Rule-based sonar trend risk observer; not a trained model.
collisionAnchorAt = -1
collisionAnchorRange = 0
collisionSampleAt = -1
collisionWindows = 0
collisionEvidenceAt = -1
collisionEvidenceRange = 0
collisionTimeToAvoidMs = 0
collisionScanRequested = False
collisionCautionUntil = 0
collisionCautionPower = 20
collisionCooldownUntil = 0
nnEscapeIndication = False
nnCautionUntil = 0
nnCautionPower = 30
nnHighWindows = 0
nnScanRequested = False
nnEvidenceRange = 0
nnEvidenceStartedAt = -1
nnEvidenceUpdatedAt = -1
nnScore = 0
nnRecentWindows: List[str] = []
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
nnPreviousX = 0
nnPreviousY = 0
nnPreviousZ = 0
nnPreviousAccelValid = False
automaticHeadlightsOn = True
headlightPreference = 0
lightSampleCount = 0
lightPendingState = -1
lightPendingSince = 0
lastLightSwitchAt = -3000
ambientLightLevel = 0
# Raw LED-matrix units, not lux; installation-specific thresholds.
HEADLIGHT_DARK_LEVEL = 20
HEADLIGHT_BRIGHT_LEVEL = 25
lightRecent: List[number] = []
lastLightDiagnosticAt = -2000
hazards = False
recovering = False
obstacleRecoveryRequested = False
recoveryAttempts = 0
totalRecoveries = 0
REVERSE_SPEED = 100
# v2.37 autonomous recovery reverse
REMOTE_REVERSE_POWER = 35
# preserve manual reverse cap
REVERSE_MS = 900
# v2.35: user-selected longer autonomous recovery burst
dockRequested = False
# 0 ordinary, 1 search, 2 possible home match, 4 scan. No charging mode.
dockMode = 0
MAX_SAVED_SCANS = 144
# Six values per slot: scan ID, time, and four relative-direction distances.
scanMemory: List[number] = []
savedScanCount = 0
nextScanSlot = 0
nextScanId = 1
flashReady = False
flashBusy = False
pendingFlashRows: List[str] = []
lastCruiseSavedAt = -2000
roamStepStartedAt = -1
roamStepSpeed = 50
flashFull = False
serialHeaderSent = False
bleConnected = False
bleOutbox: List[str] = []
bleDump: List[str] = []
homeKnown = False
homeDistances: List[number] = []
learnRequested = False
logoDownAt = -1
quietMode = False
callArmed = False
comeRequested = False
COME_STOP_CM = 10
COME_MAX_CM = 80
COME_SPEED = 30
bPending = False
firstBPressAt = 0
DOUBLE_PRESS_MS = 350
TURN_SPEED = 35
# Earlier approach checks and lower-power, stopped sonar fan turns.
# User-selected normal approach stop. Safety/risk checks can stop earlier.
ROAM_AVOID_CM = 10
BYPASS_CONTINUE_CM = 10
COLLISION_CHECK_CM = 10
ADAPTIVE_BOOST_MIN_CM = 60
ROAM_SLOW_CM = 10
AVOID_TURN_SPEED = 25
MIN_SPEED = 20
MAX_SPEED = 100
PIVOT_STOP_CM = 10
CELL_CM = 20
STOP_CM = 10
NAV_CLEAR_CM = 10
SUDDEN_DROP_CM = 12
SUDDEN_ZONE_CM = 60
CONTROL_TICK_MS = 10
SONAR_INTERVAL_MS = 60
SONAR_MAX_CM = 250
MAX_MOVES = 40
# Map: 0 unknown, 1 visited, 2 detected obstacle.
sonarDistance = 0
sonarUpdatedAt = -1000
sonarSequence = 0
cells: List[number] = []
x = 2
y = 2
heading = 0
browserAutoMode = False
browserSignal = 0
indicatingRight = False
indicatingLeft = False
# Fixed open-loop balance for the reported left pull (viewed from behind).
# Reduces the faster-assumed right side by two more command points than v2.11.
# Not measured wheel speed, automatic calibration, or heading feedback.
RIGHT_FORWARD_TRIM = 0
# Original event-driven, Vector-inspired styling; no Vector SDK/assets.
# Personality is display-only. PLAY body demo is explicit, one-shot, default OFF.
personalityMode = "CURIOUS"
playModeActive = False
playBodyEnabled = False
playBodyRequest = False
playMotionAuthorised = False
playTriggerCount = 0
playNoReaction = False
PLAY_CLEAR_CM = 60
PLAY_PULSE_POWER = 25
pipFaceKind = 0
pipFaceUntil = 0
controlEpoch = 0
startupScanning = False
startupPending = False
startupWarning = False
startupEndsAt = 0
followModeSelected = False
followEnabled = False
followTargetLocked = False
followSearchRequested = False
followSearchBusy = False
followSearchReference = 0
FOLLOW_SEARCH_TURN_MS = 70
followCruising = False
followLastRange = 0
lastFollowSavedAt = -5000
FOLLOW_STOP_CM = 10
FOLLOW_START_CM = 18
FOLLOW_EMERGENCY_CM = 10
FOLLOW_MAX_CM = 180
FOLLOW_MOTION_CM = 4
# AI may release only its own parking hold, never a manual stop or E/L fault.
aiParking = False
aiParkingSince = -1
aiParkClearSince = -1
aiParkLastSequence = -1
aiParkLastSampleAt = -1
aiParkClearSamples = 0
manualStartRequested = False
remoteManual = False
remoteDirection = ""
remoteLastCommandAt = -1
remoteDirectionSince = -1
remoteNeedsRelease = False
remoteRampAt = -1000
remoteBrakeUntil = -1
remoteThrottleSince = -1
remotePivotSince = -1
remoteApplying = False
REMOTE_TIMEOUT_MS = 450
REMOTE_REVERSE_MS = 500
REMOTE_TURN_MS = 700
running = False
lastMotorLeft = -101
lastMotorRight = -101
stopReason = "READY"
startRequested = False
moves = 0
blockedTurns = 0
dx = [0, 1, 0, -1]
dy = [-1, 0, 1, 0]
# Fresh callers reassert ordinary AUTO forward at 60 ms; other nonzero requests at 150 ms.
# Experimental suspected-impact observer, not a physical collision sensor.
# Actual commanded front-indicator lamp state, published by headlights().
indicatorLampOn = False
indicatorClickWasLit = False
indicatorClickUntil = 0
# v2.38: reverse target + weak session-only approach-context memory.
REVERSE_CLEAR_CM = 30
# heading, close sonar cm, learned time, last matched time; max 8 records.
# NOT a position map, object identity or learned model output.
approachMemory: List[number] = []
nextApproachProbeAt = 0
impactWhiteUntil = 0
impactBeepPending = False
impactLastAt = -5000
impactEligibleSince = -1
impactPrevValid = False
impactPrevX = 0
impactPrevY = 0
impactPrevZ = 0
impactPreviousSampleAt = -1
lastMotorSentAt = -1000
motorRequestSequence = 0
motorSentEpoch = -1
motorState = "BOOT_STOPPED"
motorHandoverCount = 0
wheelDriverCalls = 0
wheelDriverAt = -1
wheelDriverLeft = 0
wheelDriverRight = 0
# Command-power ceiling, not measured speed or braking distance.
# No steering inference from a forward-only sonar reading.
def cautiousAutoPower(distance: number):
    if distance <= STOP_CM:
        return 0
    if distance >= 60:
        return 100
    if distance <= 20:
        return 35
    return 35 + Math.idiv((distance - 20) * 65, 40)

# Permission, dispatch and output caching are separate; none proves wheel motion.
def motorPermission(epoch: number):
    # RC-only build: no autonomous or physical-start path may power motors.
    if not browserSession or not remoteManual or not browserManualDriveAllowed():
        return False
    return (not browserAutoMode or (bleConnected and input.running_time() - browserLastPacketAt < BROWSER_LEASE_MS)) and epoch == controlEpoch and (running or remoteManual) and not startupPending and not startupWarning and not compassPreparing and not aiParking and not (playModeActive and not playMotionAuthorised and not startupScanning) and not (remoteManual and not remoteApplying)

def motorHandover():
    global motorRequestSequence, motorSentEpoch, motorState, motorHandoverCount
    # Cache invalidation only. Never starts motors or clears a safety lock.
    motorRequestSequence += 1
    motorSentEpoch = -1
    motorHandoverCount += 1
    motorState = "HANDOVER_WAIT_REQUEST"

def motorCommit(left: number, right: number, epoch: number, sequence: number):
    global lastMotorLeft, lastMotorRight, lastMotorSentAt, motorSentEpoch, motorState
    now = input.running_time()
    ordinaryAuto = autonomousEnabled and not followEnabled and not followModeSelected and not remoteManual and not playModeActive and not recovering and not startupScanning and not compassTurnBusy and dockMode != 4 and left > 0 and left == right
    interval = 60 if ordinaryAuto else 150
    # An obsolete request that has not entered the driver owns no output.
    # Dropping it must not zero a newer request or a restarted run.
    # Explicit zero requests and post-driver corrective stops remain unconditional.
    if (left != 0 or right != 0) and (sequence != motorRequestSequence or epoch != controlEpoch):
        return
    # Every explicit zero request reaches the driver; never waits on flash.
    if left != 0 or right != 0:
        if not motorPermission(epoch):
            left = 0
            right = 0
        elif left == lastMotorLeft and right == lastMotorRight and motorSentEpoch == epoch and now - lastMotorSentAt < interval:
            return
    correctedLeft = left
    correctedRight = right
    # Equal logical wheel requests start equal. Floor/turn calibration unverified.
    # Publish before the driver: its I2C calls may yield. A newer STOP must
    # not be overwritten by this older caller's cache update on return.
    lastMotorLeft = left
    lastMotorRight = right
    lastMotorSentAt = now
    motorSentEpoch = epoch
    motorState = "STOPPED" if left == 0 and right == 0 else ("FORWARD_COMMAND" if left > 0 and right > 0 else ("REVERSE_COMMAND" if left < 0 and right < 0 else "TURN_COMMAND"))
    tpbot_motors(correctedLeft, correctedRight)
    # Bounded corrective stop if authority changed during the driver call.
    # This does not make the two wheel I2C transactions atomic.
    if (left != 0 or right != 0) and (sequence != motorRequestSequence or epoch != controlEpoch or not motorPermission(epoch)):
        lastMotorLeft = 0
        lastMotorRight = 0
        lastMotorSentAt = input.running_time()
        motorSentEpoch = -1
        motorState = "CANCELLED_COMPLETION"
        tpbot_motors(0, 0)

# Unknown range is NOT clear space. An explicitly held browser-manual
# direction may continue at its selected power only with a live sampler/lease.
# Browser-manual distance avoidance is disabled; live control still required.
remoteUnknownSince = -1
remotePressurePercent = 100
remoteSteering = 0

def browserManualDriveAllowed():
    nowUnknown = input.running_time()
    return browserSession and bleConnected and remoteManual and not remoteNeedsRelease and browserEpoch == controlEpoch and nowUnknown - browserLastPacketAt < BROWSER_LEASE_MS and nowUnknown - remoteLastCommandAt < REMOTE_TIMEOUT_MS and nowUnknown - sonarUpdatedAt <= 200 and (len(remoteDirection) == 1 and "FBLR".index_of(remoteDirection) >= 0)

def setWheels(left2: number, right2: number):
    global motorRequestSequence, sensorExportActive, motorState
    motorRequestSequence += 1
    sequence = motorRequestSequence
    epoch = controlEpoch
    # Invalid numeric input is not permission for a motor request.
    if left2 != left2 or right2 != right2:
        motorCommit(0, 0, epoch, sequence)
        reportStop("INVALID_MOTOR_COMMAND")
        return
    left2 = Math.round(max(-100, min(100, left2)))
    right2 = Math.round(max(-100, min(100, right2)))
    if not motorPermission(epoch):
        left2 = 0
        right2 = 0
    if left2 != 0 or right2 != 0:
        sensorExportActive = False
        if flashBusy:
            motorState = "WAIT_FLASH"
            while flashBusy and motorPermission(epoch) and sequence == motorRequestSequence:
                basic.pause(5)
        # No hardware has been written by this request yet. If superseded,
        # leave the newer owner's output alone instead of sending a stale STOP.
        if epoch != controlEpoch or sequence != motorRequestSequence:
            return
        if not motorPermission(epoch):
            motorCommit(0, 0, epoch, sequence)
            return
        distance = currentDistance()
        if distance <= 0 and not browserManualDriveAllowed():
            if remoteManual:
                remoteHalt("REMOTE_NO_ECHO")
            else:
                reportStop("NO_FORWARD_ECHO")
            return
        if not browserManualDriveAllowed() and not (left2 < 0 and right2 < 0) and distance > 0 and distance <= STOP_CM:
            if remoteManual:
                remoteHalt("REMOTE_OBJECT_AHEAD")
            else:
                reportStop("OBJECT_AHEAD")
            return
        if not browserManualDriveAllowed() and left2 > 0 and right2 > 0 and followEnabled and distance <= FOLLOW_EMERGENCY_CM:
            reportStop("OBJECT_AHEAD")
            return
        if autonomousEnabled and not followEnabled and not followModeSelected and not remoteManual and not playModeActive and not recovering and not startupScanning and not compassTurnBusy and dockMode != 4 and left2 > 0 and left2 == right2:
            cap = cautiousAutoPower(distance)
            left2 = min(left2, cap)
            right2 = min(right2, cap)
    if left2 <= 0 or left2 != right2:
        resetStallWatch()
    motorCommit(left2, right2, epoch, sequence)
    if not reverseCommanded() and not indicatedTurnCommanded():
        setDrivingTone(0)

def blockedRouteFault(reason: str):
    return reason == "REVERSE_TARGET_NOT_REACHED" or reason == "CLOSE_OBJECT_RETRY" or reason == "NO_CLEAR_EXIT" or reason == "NO_CLEAR_DETOUR" or reason == "POSSIBLY_STUCK_NO_EXIT" or reason == "REPEATED_PATH_FAILURE" or reason == "REPEATED_DETOUR_FAILURE" or reason == "ESCAPE_FAILED" or reason == "MORE_TURN_CLEARANCE_NEEDED"
def closeLetterFault(reason2: str):
    return reason2 == "OBJECT_AHEAD" or reason2 == "PROFILE_TOO_CLOSE" or reason2 == "TOO_CLOSE_TO_TURN" or reason2 == "TURN_CLEARANCE"
def reportStop(reason3: str):
    global compassTurnBusy, followModeSelected, followEnabled, remoteManual, recovering, closeSearchBusy, aiParking, obstacleRecoveryRequested, startRequested, learnRequested, dockRequested, comeRequested, startupPending, startupWarning, stopReason, adaptiveForwardPower, adaptiveFailureUntil, hazards, hazardEscapePending, hazardEscapeSince, closeSearchPending, closeSearchSince
    diagnosticLeft = lastMotorLeft
    diagnosticRight = lastMotorRight
    diagnosticFront = currentDistance()
    compassTurnBusy = False
    # v2.30: valid close sonar can authorise one blind, bounded reverse.
    # Never from manual/Follow, user stop, missing echo, or exhausted budget.
    closeReverse = not playModeActive and not startupScanning and reason3 == "OBJECT_AHEAD" and running and autonomousEnabled and not followModeSelected and not followEnabled and not remoteManual and not recovering and not closeSearchBusy and currentDistance() > 0 and currentDistance() <= STOP_CM and escapeAttemptCount < MAX_ESCAPE_ATTEMPTS
    aiParking = False
    wasCloseSearching = closeSearchBusy
    if wasCloseSearching and (reason3 == "MORE_TURN_CLEARANCE_NEEDED" or reason3 == "TURN_CLEARANCE"):
        reason3 = "C_SEARCH_INTERRUPTED"
    armCloseSearch = not playModeActive and not startupScanning and not closeReverse and running and not wasCloseSearching and closeLetterFault(reason3) and not followModeSelected and escapeAttemptCount < MAX_ESCAPE_ATTEMPTS
    finishEscapeAttempt("FAILED" if blockedRouteFault(reason3) or reason3 == "RECOVERY_LIMIT" else "SAFETY_STOP")
    blockedRoute = blockedRouteFault(reason3)
    armEscape = not playModeActive and not startupScanning and (closeReverse or (running and not wasCloseSearching and blockedRoute and not followModeSelected and escapeAttemptCount < MAX_ESCAPE_ATTEMPTS))
    obstacleRecoveryRequested = False
    # Stop now; only eligible escape faults can arm the bounded retry timer.
    startRequested = False
    learnRequested = False
    dockRequested = False
    comeRequested = False
    startupPending = False
    startupWarning = False
    stopReason = reason3
    stopExploring()
    noteCompassDirectionFailure(reason3)
    if blockedRoute or reason3 == "BYPASS_REBLOCKED" or reason3 == "PATH_BLOCKED":
        adaptiveForwardPower = max(20, min(25, adaptiveForwardPower - 5))
        adaptiveFailureUntil = input.running_time() + 3000
    hazards = True
    hazardEscapePending = armEscape
    hazardEscapeSince = -1
    closeSearchPending = armCloseSearch
    if armCloseSearch:
        basic.show_string("C", 0)
        closeSearchSince = input.running_time()
    if armEscape:
        # Start the delay only AFTER the eligible route letter is shown.
        # Route retries remain separate from checked C searching and E/L stops.
        basic.show_string(faultLetter(), 0)
        hazardEscapeSince = input.running_time()
        serial.write_line("RECOVERY,ARMED,REASON," + reason3 + ",FRONT_CM," + str(currentDistance()) + ",TRIES," + str(escapeAttemptCount))
    queueBLE("STOP_REASON," + reason3)
    serial.write_line("STOP_REASON," + reason3)
    recordStopDiagnostic(reason3, diagnosticFront, diagnosticLeft, diagnosticRight)
# Keep caller/preference compatibility, but never drive an unprovided LED output.

def showHazardWarning():
    return hazards or hazardEscapePending or recovering
# LED-matrix light sensing: 0=dark, 255=bright. The first reading may be 0.
# Separate thresholds and dwell times avoid reacting to a single shadow.
def updateAutomaticHeadlights():
    global lightSampleCount, ambientLightLevel, lightPendingState, lightPendingSince, automaticHeadlightsOn, lastLightSwitchAt, lastLightDiagnosticAt
    level = input.light_level()
    lightSampleCount += 1
    # The runtime's first reading can initialise sensing and return zero.
    if lightSampleCount == 1:
        return
    lightRecent.append(level)
    if len(lightRecent) > 3:
        lightRecent.shift()
    if len(lightRecent) < 3:
        return
    # Three-sample median rejects one isolated flash/shadow without blanking
    # the display or disabling LEDs (which would also disable light sensing).
    filteredLight = lightRecent[0] + lightRecent[1] + lightRecent[2] - min(lightRecent[0], min(lightRecent[1], lightRecent[2])) - max(lightRecent[0], max(lightRecent[1], lightRecent[2]))
    ambientLightLevel = filteredLight
    proposed = 1 if filteredLight <= HEADLIGHT_DARK_LEVEL else (0 if filteredLight >= HEADLIGHT_BRIGHT_LEVEL else -1)
    now = input.running_time()
    if proposed < 0 or (proposed == 1) == automaticHeadlightsOn:
        lightPendingState = -1
    elif proposed != lightPendingState:
        lightPendingState = proposed
        lightPendingSince = now
    else:
        required = 750 if proposed == 1 else 1500
        if now - lightPendingSince >= required and now - lastLightSwitchAt >= 2000:
            automaticHeadlightsOn = proposed == 1
            lastLightSwitchAt = now
            lightPendingState = -1
            headlights()
    # USB diagnostics only while parked; no new Bluetooth or display overlay.
    if not running and not startupPending and not startupWarning and now - lastLightDiagnosticAt >= 2000:
        lastLightDiagnosticAt = now
        serial.write_line("LIGHT,RAW," + str(level) + ",FILTERED," + str(filteredLight) + ",AUTO_ON," + str(1 if automaticHeadlightsOn else 0) + ",DARK_AT," + str(HEADLIGHT_DARK_LEVEL) + ",BRIGHT_AT," + str(HEADLIGHT_BRIGHT_LEVEL) + ",WARNING_OVERRIDE," + str(1 if showHazardWarning() else 0))
def headlights():
    global indicatorLampOn
    if showHazardWarning() or reverseCommanded() or hazardEscapePending:
        indicatorLampOn = False
        # hazard flashes are not directional indicators
        if Math.idiv(input.running_time(), 300) % 2 == 0:
            tpbot_singleheadlights(RGBLights.ALL, 255, 100, 0)
        else:
            tpbot_singleheadlights(RGBLights.ALL, 0, 0, 0)
        return
    white = 255 if headlightPreference == 1 or (headlightPreference == 0 and automaticHeadlightsOn) else 0
    directionalFlashOn = Math.idiv(input.running_time(), 250) % 2 == 0
    signal = browserSignal != 0 or ((indicatingLeft or indicatingRight) and (running or remoteManual))
    if signal:
        tpbot_singleheadlights(RGBLights.ALL, 255 if directionalFlashOn else 0, 100 if directionalFlashOn else 0, 0)
    else:
        tpbot_singleheadlights(RGBLights.ALL, white, white, white)
    indicatorLampOn = signal and directionalFlashOn

def clearMap():
    global roamStepStartedAt, cells, x, y, heading, moves, blockedTurns
    roamStepStartedAt = -1
    setWheels(0, 0)
    cells = []
    for i in range(25):
        cells.append(0)
    x = 2
    y = 2
    heading = 0
    moves = 0
    blockedTurns = 0
    cells[y * 5 + x] = 1
def resetStallWatch():
    global stallWatchStartedAt, stallWatchRange, stallWatchSamples, stallWatchSequence, stallWatchUpdatedAt, progressRanges, progressTimes, progressLastPower
    stallWatchStartedAt = -1
    stallWatchRange = 0
    stallWatchSamples = 0
    stallWatchSequence = -1
    stallWatchUpdatedAt = -1
    progressRanges = []
    progressTimes = []
    progressLastPower = -101
def stopExploring():
    global playModeActive, playBodyEnabled, playBodyRequest, playMotionAuthorised
    playModeActive = False
    playBodyEnabled = False
    playBodyRequest = False
    playMotionAuthorised = False
    global pipFaceUntil
    pipFaceUntil = 0
    global controlEpoch, startupScanning
    controlEpoch += 1
    startupScanning = False
    global sadCruisePrime, adaptiveForwardPower, bypassMoveIssued, bypassActive, bypassSteps, bypassStartedAt, closeSearchPending, closeSearchBusy, closeSearchSince, closeClearSince, nnEscapeIndication, nnCautionUntil, nnHighWindows, nnScanRequested, nnEvidenceStartedAt, nnEvidenceUpdatedAt, hazardEscapePending, gentleAvoidRequested, queuedExitReason, stallScanOnlyRequested, suddenDropAt, followSearchRequested, followSearchBusy, followSearchReference, indicatingLeft, roamStepStartedAt, clearCruiseSince, nextFollowAccelerationAt, followTargetLocked, followCruising, followLastRange, recovering, followEnabled, startupWarning, dockMode, indicatingRight, running
    sadCruisePrime = False
    adaptiveForwardPower = min(adaptiveForwardPower, 25)
    clearAdaptiveEvidence()
    bypassMoveIssued = False
    bypassActive = False
    bypassSteps = 0
    bypassStartedAt = -1
    closeSearchPending = False
    closeSearchBusy = False
    closeSearchSince = -1
    closeClearSince = -1
    clearEarlyRisk()
    clearCollisionRisk()
    nnEscapeIndication = False
    nnCautionUntil = 0
    nnHighWindows = 0
    nnScanRequested = False
    nnEvidenceStartedAt = -1
    nnEvidenceUpdatedAt = -1
    hazardEscapePending = False
    gentleAvoidRequested = False
    queuedExitReason = ""
    stallScanOnlyRequested = False
    resetStallWatch()
    suddenDropAt = -1
    followSearchRequested = False
    followSearchBusy = False
    followSearchReference = 0
    indicatingLeft = False
    roamStepStartedAt = -1
    clearCruiseSince = -1
    nextFollowAccelerationAt = 0
    followTargetLocked = False
    followCruising = False
    followLastRange = 0
    recovering = False
    followEnabled = False
    startupWarning = False
    dockMode = 0
    indicatingRight = False
    running = False
    setWheels(0, 0)
    headlights()
# Interruptible wait, so the stop button is checked during turns.
def waitWhileRunning(milliseconds: number):
    waitEpoch = controlEpoch
    deadline = input.running_time() + milliseconds
    while running and waitEpoch == controlEpoch and input.running_time() < deadline:
        if (lastMotorLeft != 0 or lastMotorRight != 0) and currentDistance() <= 0:
            reportStop("NO_FORWARD_ECHO")
            return False
        basic.pause(10)
    return running and waitEpoch == controlEpoch
# All consumers share ONE sonar sampler, avoiding overlapping pings.
def currentDistance():
    if input.running_time() - sonarUpdatedAt > 200:
        return 0
    return sonarDistance
def nextDistance():
    global running
    # A stop followed by a fresh start must not revive an older sonar wait.
    sampleEpoch = controlEpoch
    previous = sonarSequence
    deadline2 = input.running_time() + 250
    while running and sampleEpoch == controlEpoch and sonarSequence == previous and input.running_time() < deadline2:
        basic.pause(CONTROL_TICK_MS)
    if not running or sampleEpoch != controlEpoch or sonarSequence == previous:
        return 0
    return currentDistance()
# Measure while stationary. Use the nearest of two valid readings, up to five tries.
# This reduces some noisy readings, but cannot fix sonar blind spots.
def stopAndCheck():
    global running
    checkEpoch = controlEpoch
    setWheels(0, 0)
    if checkEpoch != controlEpoch or not waitWhileRunning(50):
        return 0
    nearest = 10000
    validReadings = 0
    attempt = 0
    while attempt < 5 and validReadings < 2:
        if not running or checkEpoch != controlEpoch:
            return 0
        measured = nextDistance()
        if not running or checkEpoch != controlEpoch:
            return 0
        if measured > 0:
            nearest = min(nearest, measured)
            validReadings += 1
        attempt += 1
    # Two echoes required. A close reading is never discarded as an outlier.
    if validReadings < 2:
        return 0
    return nearest
# v2.22: stopped compass heading for scan context. Returns -1 when
# unavailable/unreliable; callers must fail open to v2.21 timed behaviour.
def scanEntryHeading():
    # Compass removed: no sensor access, calibration or heading authority.
    return -1
# v2.22: verify a timed pivot actually rotated the chassis.
# Returns signed delta in the intended direction (deg), or -1000 when
# compass is unavailable/unreliable (caller accepts timed turn as before).
# Never reads under motor drive; caller must have stopped motors first.
def compassVerifyPivot(left3: bool, beforeHeading: number):
    # Compass removed: no sensor access, calibration or heading authority.
    return -1000
def turnRight():
    global running, indicatingLeft, indicatingRight, lastPivotWeak, heading
    turnEpoch = controlEpoch
    setWheels(0, 0)
    if not running or turnEpoch != controlEpoch:
        return
    # Signal while stopped first, then keep signalling through the turn.
    indicatingLeft = False
    indicatingRight = True
    headlights()
    if not waitWhileRunning(80 if dockMode == 4 else 250):
        if turnEpoch != controlEpoch:
            return
        indicatingRight = False
        headlights()
        return
    # v2.22: capture stopped heading before the timed pivot.
    beforeHeading2 = compassReadStopped() if compassReady else -1
    microsoftSteerWheels(200, TURN_SPEED)
    finished = waitWhileRunning(RIGHT_TURN_MS)
    if turnEpoch != controlEpoch:
        return
    setWheels(0, 0)
    if turnEpoch != controlEpoch:
        return
    indicatingRight = False
    headlights()
    lastPivotWeak = False
    if finished and running:
        delta2 = compassVerifyPivot(False, beforeHeading2)
        if not running:
            return
        if delta2 != -1000 and delta2 < 30:
            serial.write_line("COMPASS,VERIFY_RETRY,RIGHT," + str(Math.round(delta2)))
            if currentDistance() > PIVOT_STOP_CM:
                microsoftSteerWheels(200, COMPASS_TURN_POWER)
                waitForAvoidanceTurn(COMPASS_PULSE_MS)
                setWheels(0, 0)
                waitWhileRunning(80)
                delta2 = compassVerifyPivot(False, beforeHeading2)
                if not running:
                    return
            if delta2 != -1000 and delta2 < 30:
                serial.write_line("COMPASS,VERIFY_WEAK,RIGHT," + str(Math.round(delta2)))
                lastPivotWeak = True
        if not lastPivotWeak:
            heading = (heading + 1) % 4
    elif finished:
        heading = (heading + 1) % 4
    waitWhileRunning(80)
def turnLeft():
    global running, indicatingRight, indicatingLeft, lastPivotWeak, heading
    turnEpoch = controlEpoch
    setWheels(0, 0)
    if not running or turnEpoch != controlEpoch:
        return
    # Signal while stopped first, then keep signalling through the turn.
    indicatingRight = False
    indicatingLeft = True
    headlights()
    if not waitWhileRunning(80 if dockMode == 4 else 250):
        if turnEpoch != controlEpoch:
            return
        indicatingLeft = False
        headlights()
        return
    beforeHeading3 = compassReadStopped() if compassReady else -1
    microsoftSteerWheels(-200, TURN_SPEED)
    finished2 = waitWhileRunning(RIGHT_TURN_MS)
    if turnEpoch != controlEpoch:
        return
    setWheels(0, 0)
    if turnEpoch != controlEpoch:
        return
    indicatingLeft = False
    headlights()
    lastPivotWeak = False
    if finished2 and running:
        delta3 = compassVerifyPivot(True, beforeHeading3)
        if not running:
            return
        if delta3 != -1000 and delta3 < 30:
            serial.write_line("COMPASS,VERIFY_RETRY,LEFT," + str(Math.round(delta3)))
            if currentDistance() > PIVOT_STOP_CM:
                microsoftSteerWheels(-200, COMPASS_TURN_POWER)
                waitForAvoidanceTurn(COMPASS_PULSE_MS)
                setWheels(0, 0)
                waitWhileRunning(80)
                delta3 = compassVerifyPivot(True, beforeHeading3)
                if not running:
                    return
            if delta3 != -1000 and delta3 < 30:
                serial.write_line("COMPASS,VERIFY_WEAK,LEFT," + str(Math.round(delta3)))
                lastPivotWeak = True
        if not lastPivotWeak:
            heading = (heading + 3) % 4
    elif finished2:
        heading = (heading + 3) % 4
    waitWhileRunning(80)
def reverseAndRecheck():
    global running, recovering, stopReason, recoveryAttempts, totalRecoveries, hazardEscapeUsed, REVERSE_SPEED, moves
    setWheels(0, 0)
    if not running or followEnabled:
        return False
    # Do not use a missing front echo as evidence of a physical blockage.
    if currentDistance() <= 0:
        reportStop("NO_FORWARD_ECHO")
        return False
    if escapeAttemptCount >= MAX_ESCAPE_ATTEMPTS:
        reportStop("RECOVERY_LIMIT")
        return False
    recovering = True
    stopReason = "REVERSING_BRIEFLY"
    headlights()
    if not waitWhileRunning(200):
        recovering = False
        return False
    # Any valid front distance can permit a bounded reverse; missing echo cancels.
    if currentDistance() <= 0:
        reportStop("NO_FORWARD_ECHO")
        return False
    # Blind behind: existing bounded power/time burst; no claim of rear clearance.
    beginEscapeAttempt()
    recoveryAttempts += 1
    totalRecoveries += 1
    hazardEscapeUsed = True
    setWheels(-REVERSE_SPEED, -REVERSE_SPEED)
    serial.write_line("RECOVERY,REVERSE_COMMAND," + str(lastMotorLeft) + "," + str(lastMotorRight) + ",FRONT_CM," + str(currentDistance()) + ",TRIES," + str(escapeAttemptCount))
    finished3 = waitForReverseClearance(REVERSE_MS)
    setWheels(0, 0)
    recovering = False
    headlights()
    if not finished3 or not running:
        return False
    ahead = stopAndCheck()
    if not running:
        return False
    if ahead <= 0:
        reportStop("NO_FORWARD_ECHO")
        return False
    if ahead < REVERSE_CLEAR_CM:
        reportStop("RECOVERY_LIMIT" if escapeAttemptCount >= MAX_ESCAPE_ATTEMPTS else "REVERSE_TARGET_NOT_REACHED")
        return False
    # Partial travel invalidates the old timed grid estimate. Start a new
    # local origin, while preserving total-move and recovery limits.
    previousMoves = moves
    clearMap()
    moves = previousMoves
    stopReason = "RUNNING"
    return True
# Small reactive controller: STOP beats DRIVE on every sensor update.
# Sonar calls are bounded, but they and MakeCode scheduling can exceed a tick.
def forwardOneCell():
    global running
    cellEpoch = controlEpoch
    if not running:
        return False
    stepSpeed = driveSpeed
    deadline3 = input.running_time() + Math.round(FORWARD_MS * CALIBRATION_SPEED / stepSpeed)
    while running and cellEpoch == controlEpoch and input.running_time() < deadline3:
        distance = currentDistance()
        if distance <= 0 or distance <= STOP_CM:
            # Stale, invalid, or too close: stop rather than assume clear.
            if distance <= 0:
                queueRoamingExitScan("NO_FORWARD_ECHO")
            else:
                stopForKnownObstacle("OBJECT_AHEAD")
            return False
        if not running:
            break
        setWheels(stepSpeed, stepSpeed)
        basic.pause(CONTROL_TICK_MS)
    # An older cell must not stop or report success for a newer run.
    if cellEpoch != controlEpoch:
        return False
    setWheels(0, 0)
    return running and cellEpoch == controlEpoch
# Logo controls are accepted only while fully stopped. Neither starts motors.
def logoControlsAllowed():
    return not (running or startupPending or startupWarning or startupScanning or recovering or compassPreparing or compassTurnBusy or closeSearchPending or hazardEscapePending or obstacleRecoveryRequested or remoteManual or lastMotorLeft != 0 or lastMotorRight != 0)

def on_logo_pressed():
    global logoDownAt
    logoDownAt = input.running_time() if logoControlsAllowed() else -1
input.on_logo_event(TouchButtonEvent.PRESSED, on_logo_pressed)

def on_logo_released():
    global logoDownAt, quietMode, personalityMode, personalitySelectedByLogo, personalityFeedbackUntil
    started = logoDownAt
    logoDownAt = -1
    if started < 0 or not logoControlsAllowed():
        return
    if input.running_time() - started >= 1200:
        quietMode = not quietMode
        setDrivingTone(0)
        serial.write_line("QUIET," + str(1 if quietMode else 0))
        queueBLE("QUIET," + str(1 if quietMode else 0))
        personalityFeedbackUntil = input.running_time() + 1000
        # Nonblocking face feedback. No scrolling or audio acknowledgment.
        requestPipFace(0 if quietMode else 3, 1000)
        return
    if personalityMode == "CALM":
        personalityMode = "CURIOUS"
    elif personalityMode == "CURIOUS":
        personalityMode = "PLAYFUL"
    else:
        personalityMode = "CALM"
    personalitySelectedByLogo = True
    personalityFeedbackUntil = input.running_time() + 1000
    requestPipFace(0 if personalityMode == "CALM" else (3 if personalityMode == "CURIOUS" else 6), 1000)
input.on_logo_event(TouchButtonEvent.RELEASED, on_logo_released)

def dockingFault():
    global dockMode, hazards
    stopExploring()
    dockMode = 0
    hazards = True
    headlights()
# Small nearest-example comparison, not a learned route or a position fix.
def matchingOldScan(readings: List[number]):
    bestId = 0
    bestAverage = 9
    for slot in range(savedScanCount):
        base = slot * 6
        for rotation in range(4):
            total = 0
            largest = 0
            compared = 0
            for direction in range(4):
                observed = readings[(direction + rotation) % 4]
                old = scanMemory[base + 2 + direction]
                if observed > 0 and old > 0:
                    difference = abs(observed - old)
                    total += difference
                    largest = max(largest, difference)
                    compared += 1
            if compared >= 3 and total / compared < bestAverage and largest <= 15:
                bestAverage = total / compared
                bestId = scanMemory[base]
    return bestId
def rememberScan(readings2: List[number]):
    global nextScanId, nextScanSlot, savedScanCount, serialHeaderSent, flashFull
    if len(readings2) != 4:
        return
    similarId = matchingOldScan(readings2)
    id2 = nextScanId
    nextScanId += 1
    now2 = input.running_time()
    base2 = nextScanSlot * 6
    scanMemory[base2] = id2
    scanMemory[base2 + 1] = now2
    for direction2 in range(4):
        scanMemory[base2 + 2 + direction2] = readings2[direction2]
    nextScanSlot = (nextScanSlot + 1) % MAX_SAVED_SCANS
    savedScanCount = min(MAX_SAVED_SCANS, savedScanCount + 1)
    if not serialHeaderSent:
        serial.write_line("scan_id,time_ms,front_cm,right_cm,back_cm,left_cm,similar_scan_id")
        serialHeaderSent = True
    scanLine = "" + str(id2) + "," + str(now2) + "," + str(readings2[0]) + "," + str(readings2[1]) + "," + str(readings2[2]) + "," + str(readings2[3]) + "," + str(similarId)
    serial.write_line(scanLine)
    queueBLE("SCAN," + scanLine)
    if flashReady and not flashFull:
        if len(pendingFlashRows) >= MAX_SAVED_SCANS:
            pendingFlashRows.shift()
            queueBLE("FLASH,QUEUE_OVERFLOW")
        pendingFlashRows.append(scanLine)
# Read in four directions, turning the WHOLE robot, then approximately
# restore its initial heading. Keep ample space around it for turning.
def scanPlace():
    global dockMode, running
    readings3: List[number] = []
    dockMode = 4
    for direction3 in range(4):
        distance2 = stopAndCheck()
        if not running:
            return []
        readings3.append(distance2)
        # Unknown is not permission to pivot, especially in the startup scan.
        if distance2 <= 0:
            reportStop("NO_FORWARD_ECHO")
            return []
        if distance2 <= PIVOT_STOP_CM:
            reportStop("TOO_CLOSE_TO_TURN")
            return []
        turnRight()
        if not running:
            return []
        # v2.22: a verified weak turn invalidates cardinal labelling.
        if lastPivotWeak:
            serial.write_line("SCAN,WEAK_TURN,ABORT")
            return []
    rememberScan(readings3)
    motorHandover()
    return readings3
def looksLikeHome(readings4: List[number]):
    global homeKnown
    if not homeKnown or len(readings4) != 4:
        return False
    for rotation2 in range(4):
        totalError = 0
        largestError = 0
        compared2 = 0
        for j in range(4):
            observed2 = readings4[(j + rotation2) % 4]
            if observed2 > 0 and homeDistances[j] > 0:
                error = abs(observed2 - homeDistances[j])
                totalError += error
                largestError = max(largestError, error)
                compared2 += 1
        if compared2 >= 3 and totalError / compared2 <= 8 and largestError <= 15:
            return True
    return False
def learnHome():
    global running, hazards, homeDistances, homeKnown, stopReason
    running = True
    hazards = False
    readings5 = scanPlace()
    if not running:
        return
    if len(readings5) != 4:
        dockingFault()
        return
    validDirections = 0
    for k in range(4):
        if readings5[k] > 0:
            validDirections += 1
    if validDirections < 3:
        reportStop("HOME_NEEDS_3_ECHOES")
        return
    homeDistances = readings5
    homeKnown = True
    stopExploring()
    stopReason = "HOME_SAVED"
    queueBLE("HOME SAVED")
def searchForHome():
    global homeKnown, running, hazards, dockMode
    if not homeKnown:
        dockingFault()
        return
    running = True
    hazards = False
    deadline4 = input.running_time() + 90000
    # A bounded wander, NOT a complete exploration or shortest-path return.
    attempt2 = 0
    while attempt2 < 8 and running and input.running_time() < deadline4:
        readings6 = scanPlace()
        if not running:
            return
        if len(readings6) != 4:
            dockingFault()
            return
        if looksLikeHome(readings6):
            stopExploring()
            dockMode = 2
            led.stop_animation()
            return
        dockMode = 1
        # Break up repeated paths by occasionally choosing a new heading.
        turns = randint(0, 1)
        turn = 0
        while turn < turns and running:
            turnRight()
            turn += 1
        ahead2 = stopAndCheck()
        if not running:
            return
        if ahead2 <= 0:
            dockingFault()
            return
        if ahead2 > NAV_CLEAR_CM:
            if not forwardOneCell():
                if dockMode != 0:
                    dockingFault()
                return
        else:
            turnRight()
        attempt2 += 1
    if running:
        dockingFault()
# Approach only the object straight ahead. Never claim it is the caller.
# Short bursts, fresh stationary checks, and a fixed total movement limit.
def comeCloser():
    global hazards, running, indicatingRight
    hazards = False
    running = True
    indicatingRight = False
    # Give a visible pause before any movement.
    if not waitWhileRunning(700):
        stopExploring()
        return
    for burst in range(8):
        distance3 = stopAndCheck()
        if not running or distance3 <= COME_STOP_CM or distance3 > COME_MAX_CM:
            break
        deadline5 = input.running_time() + 120
        while running and input.running_time() < deadline5:
            ahead3 = currentDistance()
            if ahead3 <= COME_STOP_CM or ahead3 > COME_MAX_CM:
                stopExploring()
                return
            setWheels(COME_SPEED, COME_SPEED)
            basic.pause(CONTROL_TICK_MS)
        setWheels(0, 0)
        if not running:
            break
    stopExploring()
# A small trend detector. Ignore unknowns, out-of-range values and jumps
# that do not roughly progress away. This is a heuristic, not identification.
def recedingTarget(first: number, middle: number, last: number):
    if first <= 0 or middle <= 0 or last <= FOLLOW_START_CM:
        return False
    if first > FOLLOW_MAX_CM or middle > FOLLOW_MAX_CM or last > FOLLOW_MAX_CM:
        return False
    return last - first >= FOLLOW_MOTION_CM and middle >= first - 2 and last >= middle - 2
def loseFollowTarget():
    global followSearchBusy, followSearchReference, followSearchRequested, followTargetLocked, followCruising, followLastRange, stopReason
    # Schedule only one search for a previously acquired target. An initial
    # lack of motion must not start repeated left/right searching.
    if followTargetLocked and followEnabled and running and not followSearchBusy:
        followSearchReference = followLastRange
        followSearchRequested = followSearchReference > 0
    setWheels(0, 0)
    followTargetLocked = False
    followCruising = False
    followLastRange = 0
    stopReason = "WATCHING_FOR_MOTION"
def followPeekTurn(left4: bool, duration2: number):
    global running, followEnabled, indicatingLeft, indicatingRight
    setWheels(0, 0)
    if not running or not followEnabled:
        return False
    near = currentDistance()
    if near > 0 and near <= PIVOT_STOP_CM:
        reportStop("TOO_CLOSE_TO_TURN")
        return False
    indicatingLeft = left4
    indicatingRight = not left4
    headlights()
    if not waitWhileRunning(80):
        return False
    if left4:
        microsoftSteerWheels(-200, TURN_SPEED)
    else:
        microsoftSteerWheels(200, TURN_SPEED)
    completed = waitWhileRunning(duration2)
    setWheels(0, 0)
    indicatingLeft = False
    indicatingRight = False
    headlights()
    return completed and running and followEnabled
def followCandidate(distance4: number):
    return distance4 > FOLLOW_STOP_CM and distance4 <= FOLLOW_MAX_CM and followSearchReference > 0 and abs(distance4 - followSearchReference) <= 25
def readTargetProfile():
    global running, followEnabled
    setWheels(0, 0)
    if not running or not followEnabled:
        return []
    centre = stopAndCheck()
    if not running or centre < 30 or centre > 120:
        return []
    if not followPeekTurn(True, FOLLOW_SEARCH_TURN_MS):
        return []
    left5 = stopAndCheck()
    if not running:
        return []
    if left5 > 0 and left5 <= STOP_CM:
        reportStop("PROFILE_TOO_CLOSE")
        return []
    if not followPeekTurn(False, FOLLOW_SEARCH_TURN_MS * 2):
        return []
    right3 = stopAndCheck()
    if not running:
        return []
    if right3 > 0 and right3 <= STOP_CM:
        reportStop("PROFILE_TOO_CLOSE")
        return []
    if not followPeekTurn(True, FOLLOW_SEARCH_TURN_MS):
        return []
    finalCentre = stopAndCheck()
    if not running or not followEnabled:
        return []
    if finalCentre > 0 and finalCentre <= STOP_CM:
        reportStop("PROFILE_TOO_CLOSE")
        return []
    # Unknown echoes and moving/inconsistent centres cannot form a profile.
    if left5 <= 0 or right3 <= 0 or finalCentre <= 0 or abs(finalCentre - centre) > 10:
        return []
    return [left5, finalCentre, right3]
def profileDifference(a: List[number], b: List[number]):
    return max(abs((a[0] - a[1]) - (b[0] - b[1])),
        abs((a[2] - a[1]) - (b[2] - b[1])))
def similarTargetProfile(candidate: List[number]):
    if len(targetProfile) != 3:
        return True
    if len(candidate) != 3:
        return False
    # Never let gradual updates wander arbitrarily far from the first view.
    if profileDifference(candidate, targetProfile) > 25:
        return False
    if len(targetProfileBank) == 0:
        return profileDifference(candidate, targetProfile) <= 15
    base3 = 0
    while base3 < len(targetProfileBank):
        old2 = [targetProfileBank[base3],
            targetProfileBank[base3 + 1],
            targetProfileBank[base3 + 2]]
        if profileDifference(candidate, old2) <= 15:
            return True
        base3 += 3
    return False
def rememberTargetView(view: List[number], newTarget: bool):
    global targetProfile, targetProfileBank
    if len(view) != 3:
        return
    for l in range(3):
        if not (view[l] > 0 and view[l] <= 500):
            return
    if view[1] < 30 or view[1] > 120:
        return
    if not newTarget and len(targetProfile) != 3:
        return
    if newTarget:
        targetProfile = [view[0], view[1], view[2]]
        targetProfileBank = []
    elif not similarTargetProfile(view):
        return
    base4 = 0
    while base4 < len(targetProfileBank):
        old3 = [targetProfileBank[base4],
            targetProfileBank[base4 + 1],
            targetProfileBank[base4 + 2]]
        if profileDifference(view, old3) <= 3 and abs(view[1] - old3[1]) <= 5:
            return
        base4 += 3
    if len(targetProfileBank) >= MAX_TARGET_VIEWS * 3:
        for m in range(3):
            targetProfileBank.shift()
    for n in range(3):
        targetProfileBank.append(view[n])
def searchNearbyForTarget():
    global followSearchRequested, running, followEnabled, followSearchBusy, dockMode, stopReason, followTargetLocked, followCruising, followLastRange
    followSearchRequested = False
    if not running or not followEnabled:
        return
    followSearchBusy = True
    dockMode = 4
    stopReason = "SEARCHING_NEARBY"
    # Left of original heading, then across to the right. If no plausible
    # echo appears, approximately restore the original heading and wait.
    for side in range(2):
        duration3 = FOLLOW_SEARCH_TURN_MS if side == 0 else FOLLOW_SEARCH_TURN_MS * 2
        if not followPeekTurn(side == 0, duration3):
            followSearchBusy = False
            return
        distance5 = stopAndCheck()
        if not running or not followEnabled:
            followSearchBusy = False
            return
        confirmed = 0
        if followCandidate(distance5):
            confirmed = stopAndCheck()
            if not running or not followEnabled:
                followSearchBusy = False
                return
        if followCandidate(distance5) and followCandidate(confirmed) and abs(confirmed - distance5) <= 10:
            distance5 = min(distance5, confirmed)
            if len(targetProfile) == 3:
                candidateProfile = readTargetProfile()
                if not running or not followEnabled:
                    followSearchBusy = False
                    return
                if not similarTargetProfile(candidateProfile):
                    continue
                distance5 = candidateProfile[1]
                if not followCandidate(distance5):
                    continue
                rememberTargetView(candidateProfile, False)
            followTargetLocked = True
            followCruising = False
            followLastRange = distance5
            followSearchBusy = False
            dockMode = 0
            stopReason = "POSSIBLE_TARGET_FOUND"
            saveParkedFollowReading(distance5)
            return
    if running and followEnabled:
        followPeekTurn(True, FOLLOW_SEARCH_TURN_MS)
    followSearchBusy = False
    dockMode = 0
    if running:
        stopReason = "WATCHING_FOR_MOTION"
def saveParkedFollowReading(distance6: number):
    global lastFollowSavedAt
    if distance6 > 0 and lastMotorLeft == 0 and lastMotorRight == 0 and input.running_time() - lastFollowSavedAt >= 5000:
        rememberScan([distance6, 0, 0, 0])
        lastFollowSavedAt = input.running_time()
def followWatchStep():
    global running, followEnabled, followTargetLocked, stopReason, followCruising, followLastRange, targetProfile, targetProfileBank, followSearchBusy, dockMode, nextFollowAccelerationAt
    if not running or not followEnabled:
        return
    if followSearchRequested:
        searchNearbyForTarget()
        return
    if not followTargetLocked:
        setWheels(0, 0)
        stopReason = "WATCHING_FOR_MOTION"
        if not waitWhileRunning(120):
            return
        first2 = nextDistance()
        if not waitWhileRunning(100):
            return
        middle2 = nextDistance()
        if not waitWhileRunning(100):
            return
        last2 = nextDistance()
        if not running or not followEnabled:
            return
        if not recedingTarget(first2, middle2, last2):
            basic.pause(20)
            return
        followTargetLocked = True
        followCruising = False
        followLastRange = last2
        saveParkedFollowReading(last2)
        targetProfile = []
        targetProfileBank = []
        followSearchBusy = True
        dockMode = 4
        learned = readTargetProfile()
        if not running or not followEnabled:
            return
        followSearchBusy = False
        dockMode = 0
        if len(learned) == 3:
            rememberTargetView(learned, True)
            followLastRange = learned[1]
            queueBLE("PROFILE,SAVED," + str(learned[0]) + "," + str(learned[1]) + "," + str(learned[2]))
    distance7 = currentDistance()
    if distance7 <= 0 or distance7 > FOLLOW_MAX_CM:
        loseFollowTarget()
        basic.pause(30)
        return
    # A large positive jump may be a wall behind a target that moved away
    # sideways. Give up the lock rather than chasing the background.
    if followLastRange > 0 and distance7 - followLastRange > 35:
        loseFollowTarget()
        return
    followLastRange = distance7
    if distance7 <= FOLLOW_STOP_CM:
        followCruising = False
        setWheels(0, 0)
        stopReason = "FOLLOW_GAP_REACHED"
        saveParkedFollowReading(distance7)
        basic.pause(40)
        return
    if not followCruising and distance7 < FOLLOW_START_CM:
        setWheels(0, 0)
        stopReason = "FOLLOW_GAP_REACHED"
        basic.pause(40)
        return
    followCruising = True
    # Lower the command near the desired gap. Respect the selected maximum,
    # with a 60% ceiling in following mode (open roaming can use up to 100%).
    maximum = min(driveSpeed, 60)
    maximum = min(maximum, frontPowerLimit(distance7))
    requested = Math.round(35 + (distance7 - FOLLOW_STOP_CM) * 0.5)
    speed = min(maximum, max(40, requested))
    if running and followEnabled:
        stopReason = "FOLLOWING_TARGET"
        # Slow down immediately, but step up gently while already moving.
        if lastMotorLeft > 0 and lastMotorLeft == lastMotorRight and speed > lastMotorLeft:
            if input.running_time() < nextFollowAccelerationAt:
                speed = lastMotorLeft
            else:
                speed = min(speed, lastMotorLeft + 5)
                nextFollowAccelerationAt = input.running_time() + 120
        elif lastMotorLeft <= 0:
            nextFollowAccelerationAt = input.running_time() + 120
        setWheels(speed, speed)
    # Do not stop the wheels just because this update ends. The shared sonar
    # task continues measuring; the next update adjusts the same movement.
    basic.pause(20)
# no larger distance-based speed gates
def baseFrontPowerLimit(distance8: number):
    if distance8 <= 0 or distance8 <= STOP_CM:
        return 0
    return normalForwardCeiling()
def frontPowerLimit(distance9: number):
    global followEnabled
    limit = baseFrontPowerLimit(distance9)
    if userSpeedControl:
        return limit
    if running and not followEnabled and collisionRiskConfirmed() and input.running_time() < collisionCautionUntil:
        limit = min(limit, collisionCautionPower)
    if running and not followEnabled and neuralStuckConfirmed() and input.running_time() < nnCautionUntil:
        limit = min(limit, nnCautionPower)
    if running and not followEnabled and earlyRiskConfirmed() and input.running_time() < earlyCautionUntil:
        limit = min(limit, earlyCautionPower)
    return limit
def roamingApproachPower(distance10: number):
    global followEnabled
    cap = frontPowerLimit(distance10)
    if not followEnabled and input.running_time() < detourCruiseUntil:
        cap = min(cap, 25)
    return cap
def applyFrontSpeedLimit():
    global running
    if not running or lastMotorLeft <= 0 or lastMotorLeft != lastMotorRight:
        return
    distance11 = currentDistance()
    if distance11 <= 0:
        queueRoamingExitScan("NO_FORWARD_ECHO")
        return
    if distance11 <= STOP_CM:
        reportStop("OBJECT_AHEAD")
        return
    limit2 = roamingApproachPower(distance11) if followEnabled else adaptiveRequestedPower(distance11)
    if limit2 < lastMotorLeft:
        setWheels(limit2, limit2)
def roamCruiseStep():
    global followEnabled, running, clearCruiseSince, clearEscapeEvidenceRange, recentExitFailures, rapidReblockUntil, rapidReblockCount, lastCheckedExitRange, lastCheckedExitHeading, escapeAttemptCount, hazardEscapeUsed, userSpeedControl, roamStepStartedAt, roamStepSpeed, moves, recoveryAttempts, autonomousEnabled, stopReason, lastCruiseSavedAt
    if checkRememberedApproach():
        return
    if bypassActive and running and not followEnabled:
        runBypassStep()
        return
    if not running or followEnabled:
        return
    distance12 = currentDistance()
    if sadCruisePrime:
        distance12 = primeSadCruisePower()
        if not running:
            return
    if distance12 <= 0:
        queueRoamingExitScan("NO_FORWARD_ECHO")
        return
    if distance12 <= ROAM_AVOID_CM:
        reportStop("OBJECT_AHEAD")
        return
    if distance12 <= ADAPTIVE_BOOST_MIN_CM:
        # Driving closer is not evidence of a clear escape. Do not refill
        # the reverse budget merely by crawling near an obstacle.
        clearCruiseSince = -1
        clearEscapeEvidenceRange = 0
    elif clearCruiseSince < 0:
        clearCruiseSince = input.running_time()
        clearEscapeEvidenceRange = distance12
    # Forget the trouble only after sustained commanded clear cruising.
    # This is elapsed driving time, NOT proof that the wheels made progress.
    if clearCruiseSince >= 0 and input.running_time() - clearCruiseSince >= 4000:
        recentExitFailures = 0
        if abs(distance12 - clearEscapeEvidenceRange) >= 8:
            finishEscapeAttempt("PROGRESS")
            rapidReblockUntil = 0
            rapidReblockCount = 0
            if lastCheckedExitRange > 0 and input.running_time() - lastCheckedExitAt <= 15000:
                rememberExitChoice(lastCheckedExitRange,
                    lastCheckedExitLeft,
                    True,
                    lastCheckedExitHeading)
                lastCheckedExitRange = 0
                lastCheckedExitHeading = -1
            escapeAttemptCount = 0
            hazardEscapeUsed = False
    cruisingPower = min(driveSpeed, 40) if not userSpeedControl and recentExitFailures >= 2 else normalForwardCeiling()
    cruisingPower = min(cruisingPower, adaptiveRequestedPower(distance12))
    if input.running_time() < detourCruiseUntil:
        cruisingPower = min(cruisingPower, 25)
    if roamStepStartedAt < 0:
        roamStepStartedAt = input.running_time()
        roamStepSpeed = cruisingPower
    stepDuration = Math.round(FORWARD_MS * CALIBRATION_SPEED / roamStepSpeed)
    if input.running_time() - roamStepStartedAt >= stepDuration:
        moves += 1
        recoveryAttempts = 0
        roamStepStartedAt = input.running_time()
        roamStepSpeed = cruisingPower
    if not autonomousEnabled and moves >= MAX_MOVES:
        reportStop("RUN_LIMIT")
        return
    stopReason = "FORWARD_REQUESTED_UNVERIFIED"
    cruisingPower = userCruiseRamp(cruisingPower)
    setWheels(cruisingPower, cruisingPower)
    if input.running_time() - lastCruiseSavedAt >= 2000:
        # RAM and BLE immediately; actual flash write waits until stopped.
        rememberScan([distance12, 0, 0, 0])
        lastCruiseSavedAt = input.running_time()
# ---------- BUTTON TOGGLES ----------
def cycleSpeed():
    selectSpeedLevel(speedLevel % 5 + 1)
def selectSpeedLevel(level2: number):
    global motorPowerDisplayUntil, speedLevel, driveSpeed, adaptiveForwardPower
    if level2 < 1 or level2 > 5 or Math.round(level2) != level2:
        return
    if fixedAutoForward():
        # Full normal AUTO was explicitly requested. Do not display a lower
        # level while silently driving at 100. A/A+B/STOP remain immediate.
        motorPowerDisplayUntil = input.running_time() + 2500
        led.stop_animation()
        queueBLE("SPEED,100,AUTO_POWER,100,LEVEL,5")
        queueBLE("SPEED_CONTROL,AUTO_FIXED_100,AI_SPEED,OFF")
        return
    speedLevel = level2
    driveSpeed = speedPowers[speedLevel - 1]
    markSettingsChanged()
    adaptiveForwardPower = min(adaptiveForwardPower, driveSpeed)
    applyFrontSpeedLimit()
    if remoteManual:
        remoteDriveStep()
    motorPowerDisplayUntil = input.running_time() + 2500
    led.stop_animation()
    queueBLE("SPEED," + str(normalForwardCeiling()) + ",AUTO_POWER," + str((100 if fixedAutoForward() else (driveSpeed if userSpeedControl else adaptiveForwardPower))) + ",LEVEL," + str(activeSpeedLevel()))
    queueBLE("PREF," + str(activeSpeedLevel()) + ",SAVE," + preferenceSaveStatus())

def on_button_pressed_a():
    # RC is armed explicitly through its supervised browser session only.
    bleStopAll()
input.on_button_pressed(Button.A, on_button_pressed_a)

def on_button_pressed_ab():
    # Always stop/cancel; never starts a mode or motor movement.
    bleStopAll()
input.on_button_pressed(Button.AB, on_button_pressed_ab)

def on_button_pressed_b():
    global bPending, showMph, firstBPressAt
    now3 = input.running_time()
    if bPending and now3 - firstBPressAt <= DOUBLE_PRESS_MS:
        bPending = False
        showMph = not showMph
        led.stop_animation()
        basic.clear_screen()
    else:
        if bPending:
            cycleSpeed()
        bPending = True
        firstBPressAt = now3
input.on_button_pressed(Button.B, on_button_pressed_b)

def on_forever():
    global bPending
    if bPending and input.running_time() - firstBPressAt > DOUBLE_PRESS_MS:
        bPending = False
        cycleSpeed()
    basic.pause(10)
basic.forever(on_forever)

clearMap()
headlights()
led.set_brightness(255)
basic.show_icon(IconNames.YES, 0)
initialiseScanStorage()

def on_forever2():
    updateAutomaticHeadlights()
    basic.pause(250)
basic.forever(on_forever2)

# Refresh indicators independently without blocking the stop button.

def on_forever3():
    headlights()
    basic.pause(50)
basic.forever(on_forever3)

# Immediate stop happens in this function. Reversing is deferred to the
# navigation task, never performed from the sonar sampler.
def rememberExitChoice(range2: number, left6: bool, clear: bool, contextHeading: number = -1000):
    if not (range2 > PIVOT_STOP_CM and range2 <= 180):
        return
    heading2 = (compassStartHeading if compassTurnBusy else scanContextHeading) if contextHeading == -1000 else contextHeading
    if not clear:
        requestPipFace(4, 700)
        rememberFailedDirection(range2, left6, heading2)
    if len(exitChoiceMemory) >= MAX_EXIT_CHOICES * 5:
        # Prefer evicting neutral checks, not evidenced progress/failures.
        removeAt = 0
        o = 0
        while o < len(exitChoiceMemory):
            if exitChoiceMemory[o + 2] == 2:
                removeAt = o
                break
            o += 5
        p = removeAt + 5
        while p < len(exitChoiceMemory):
            exitChoiceMemory[p - 5] = exitChoiceMemory[p]
            p += 1
        for q in range(5):
            exitChoiceMemory.pop()
    exitChoiceMemory.append(range2)
    exitChoiceMemory.append(1 if left6 else 0)
    exitChoiceMemory.append(1 if clear else 0)
    exitChoiceMemory.append(input.running_time())
    exitChoiceMemory.append(heading2)
def preferredExitLeft(range3: number):
    memoryHeading = compassStartHeading if compassTurnBusy else scanContextHeading
    failedLeft = failedDirectionCooling(range3, True, memoryHeading)
    failedRight = failedDirectionCooling(range3, False, memoryHeading)
    if failedLeft and not failedRight:
        return False
    if failedRight and not failedLeft:
        return True
    # A recent failure beats a pile of older positive examples. A fresh
    # PROGRESS outcome can rehabilitate it; a clear echo alone cannot.
    blockedLeft = routeDirectionCooling(range3, True)
    blockedRight = routeDirectionCooling(range3, False)
    if blockedLeft and not blockedRight:
        return False
    if blockedRight and not blockedLeft:
        return True
    freshLeft = latestDirectionalOutcome(range3, True)
    freshRight = latestDirectionalOutcome(range3, False)
    if freshLeft == 0 and freshRight != 0:
        return False
    if freshRight == 0 and freshLeft != 0:
        return True
    leftScore = 0
    rightScore = 0
    now4 = input.running_time()
    if range3 > PIVOT_STOP_CM and range3 <= 180:
        queryHeading = compassStartHeading if compassTurnBusy else scanContextHeading
        base5 = 0
        for base5 in range(0, len(exitChoiceMemory), 5):
            age = now4 - exitChoiceMemory[base5 + 3]
            if age < 0 or age > 180000 or abs(exitChoiceMemory[base5] - range3) > 10:
                continue
            storedHeading = exitChoiceMemory[base5 + 4]
            headingKnown = queryHeading >= 0 and storedHeading >= 0
            if headingKnown and abs(compassDelta(storedHeading, queryHeading)) > 35:
                continue
            # Provisional clearance is neutral. Actual progress earns credit;
            # recent examples matter more than examples two minutes old.
            # Unknown-heading matches are weak evidence (half weight).
            outcome = exitChoiceMemory[base5 + 2]
            baseScore = 3 if outcome == 1 else (-4 if outcome == 0 else 0)
            if not headingKnown:
                baseScore = 1 if outcome == 1 else (-2 if outcome == 0 else 0)
            score = baseScore * (2 if age < 60000 else 1)
            if exitChoiceMemory[base5 + 1] == 1:
                leftScore += score
            else:
                rightScore += score
    if leftScore != rightScore:
        return leftScore > rightScore
    return recentExitFailures >= 2 and recentExitFailures % 2 == 0
def rememberCheckedExit(range4: number, left7: bool):
    # Happy means a candidate direction was accepted, not verified safe travel.
    requestPipFace(3, 700)
    global lastCheckedExitHeading, lastCheckedExitRange, lastCheckedExitLeft, lastCheckedExitAt
    rememberExitChoice(range4, left7, True)
    # A clear echo is NOT proof of a successful escape. Keep it neutral
    # until sustained cruising also changes the measured front distance.
    if range4 > PIVOT_STOP_CM and range4 <= 180 and len(exitChoiceMemory) >= 5:
        exitChoiceMemory[len(exitChoiceMemory) - 3] = 2
    lastCheckedExitHeading = compassStartHeading if compassTurnBusy else scanContextHeading
    if escapeAttemptActive:
        queueEscapeEvent("CHECKED_CLEAR", "LEFT" if left7 else "RIGHT")
    lastCheckedExitRange = range4
    lastCheckedExitLeft = left7
    lastCheckedExitAt = input.running_time()
def queueRoamingExitScan(reason4: str):
    global running, bypassReplanContext, rapidReblockCount, rapidReblockUntil, followEnabled, followModeSelected, lastCheckedExitRange, lastCheckedExitHeading, recentExitFailures, lastExitTroubleAt, clearCruiseSince, obstacleRecoveryRequested, queuedExitReason, hazards, dockMode, stopReason
    # Ignore stale background requests once stopped; do not rearm a latched
    # fault or a manual stop just because another sensor task calls here.
    if not running:
        return
    # A recently checked clear route is not grounds for another flat-sonar
    # stuck guess immediately. This never gates actual sonar hazard stops,
    # collision forecasts, early closing-risk checks or user commands.
    if sadRecheckPolicyActive() and reason4 == "POSSIBLY_STUCK" and input.running_time() < sadStuckCooldownUntil:
        return
    if bypassActive and (reason4 == "PATH_BLOCKED" or reason4 == "BYPASS_REBLOCKED"):
        reason4 = "BYPASS_REBLOCKED"
        bypassReplanContext = bypassContextRange
        now5 = input.running_time()
        # Never call a rejected pre-move check a failed movement attempt.
        if bypassMoveIssued and bypassSteps <= 1 and now5 - bypassStartedAt <= 1800:
            rapidReblockCount = min(2, rapidReblockCount + 1) if now5 < rapidReblockUntil else 1
            rapidReblockUntil = now5 + 12000
            serial.write_line("BRAIN,RAPID_REBLOCK,CAUTION," + str(rapidReblockCount))
    wasRoaming = running and not playModeActive and not followEnabled and not followModeSelected
    routeFailure = wasRoaming and reason4 != "REMEMBERED_APPROACH" and reason4 != "EARLY_PATH_RISK" and reason4 != "COLLISION_RISK" and reason4 != "NO_FORWARD_ECHO"
    if routeFailure:
        if lastCheckedExitRange > 0 and input.running_time() - lastCheckedExitAt <= 15000:
            # v2.22: only blame the checked exit when the robot made no
            # cruise progress after taking it (same 4s/8cm thresholds
            # roamCruiseStep uses to upgrade to PROGRESS). A good exit
            # that led to a new obstacle after real progress is not
            # penalised as a bad exit.
            blameNow = input.running_time()
            progressed = clearCruiseSince >= 0 and blameNow - clearCruiseSince >= 4000 and abs(currentDistance() - clearEscapeEvidenceRange) >= 8
            serial.write_line("MEM,EXIT_BLAME," + str((0 if progressed else 1)) + ",PROGRESSED," + str((1 if progressed else 0)))
            rememberExitChoice(lastCheckedExitRange,
                lastCheckedExitLeft,
                progressed,
                lastCheckedExitHeading)
            finishEscapeAttempt("PROGRESS" if progressed else "FAILED")
            lastCheckedExitRange = 0
            lastCheckedExitHeading = -1
        now6 = input.running_time()
        recentExitFailures = recentExitFailures + 1 if now6 - lastExitTroubleAt <= 12000 else 1
        lastExitTroubleAt = now6
        clearCruiseSince = -1
    canRetry = wasRoaming and reason4 != "NO_FORWARD_ECHO" and escapeAttemptCount < MAX_ESCAPE_ATTEMPTS and recentExitFailures < 4
    if routeFailure and recentExitFailures >= 4:
        reason4 = "REPEATED_PATH_FAILURE"
    reportStop(reason4)
    if reason4 == "OBJECT_AHEAD" and hazardEscapePending:
        return
    if canRetry:
        obstacleRecoveryRequested = True
        queuedExitReason = reason4
        hazards = False
        dockMode = 4
        stopReason = "WAITING_TO_SCAN"
def stopForKnownObstacle(reason5: str):
    queueRoamingExitScan(reason5)
def resumeAfterExitScan(distance13: number):
    global sadStuckCooldownUntil, sadCruiseEvidenceSince, sadCruiseEvidenceSequence, moves, dockMode, hazards, stopReason, followEnabled, followModeSelected, bypassActive, bypassMoveIssued, adaptiveForwardPower, bypassSteps, bypassStartedAt, bypassContextRange
    if distance13 <= requiredExitClearance():
        reportStop("NO_CLEAR_EXIT")
        return
    if sadRecheckPolicyActive():
        sadStuckCooldownUntil = input.running_time() + SAD_STUCK_RECHECK_COOLDOWN_MS
        sadCruiseEvidenceSince = -1
        sadCruiseEvidenceSequence = -1
    previousMoves2 = moves
    clearMap()
    moves = previousMoves2
    dockMode = 0
    hazards = False
    stopReason = "CLEAR_PATH_FOUND"
    bypassActive = running and not followEnabled and not followModeSelected
    bypassMoveIssued = False
    adaptiveForwardPower = min(adaptiveForwardPower, 25)
    clearAdaptiveEvidence()
    bypassSteps = 0
    bypassStartedAt = input.running_time()
    bypassContextRange = lastCheckedExitRange if lastCheckedExitRange > 0 else distance13
    rememberScan([distance13, 0, 0, 0])
    motorHandover()
    queueBLE("PATH,CLEAR")
# A bounded side-to-side fan, not a full-circle spin. Timed angles are
# approximate: these legacy scan pivots remain timed; only stuck half-turns use compass feedback.
# Recheck available front sonar during each slow pivot as well as after it.
# This cannot measure side/rear clearance or guarantee a collision-free turn.
def waitForAvoidanceTurn(milliseconds2: number):
    global running, compassTurnBusy
    turnEpoch = controlEpoch
    startedTurn = input.running_time()
    deadline6 = startedTurn + milliseconds2
    while running and turnEpoch == controlEpoch and input.running_time() < deadline6:
        basic.pause(10)
        if not running or turnEpoch != controlEpoch:
            return False
        range5 = currentDistance()
        if range5 <= 0:
            reportStop("NO_FORWARD_ECHO")
            return False
        if range5 <= STOP_CM:
            reportStop("OBJECT_AHEAD")
            return False
        if range5 <= PIVOT_STOP_CM:
            reportStop("MORE_TURN_CLEARANCE_NEEDED")
            return False
        if smoothAutonomousDrive() and not compassTurnBusy and lastMotorLeft * lastMotorRight < 0:
            power = min(checkedAutoTurnPower(), 12 + Math.idiv(input.running_time() - startedTurn, 6))
            setWheels(-power if lastMotorLeft < 0 else power,
                -power if lastMotorRight < 0 else power)
    return running and turnEpoch == controlEpoch
def checkedEscapePivot(left8: bool):
    global running, indicatingLeft, indicatingRight, lastPivotWeak
    setWheels(0, 0)
    if not running or followEnabled:
        return False
    near2 = currentDistance()
    if near2 <= 0:
        reportStop("NO_FORWARD_ECHO")
        return False
    if near2 <= PIVOT_STOP_CM:
        reportStop("OBJECT_AHEAD" if near2 <= STOP_CM else "MORE_TURN_CLEARANCE_NEEDED")
        return False
    indicatingLeft = left8
    indicatingRight = not left8
    headlights()
    if not waitWhileRunning(80):
        return False
    near2 = currentDistance()
    if near2 <= 0:
        reportStop("NO_FORWARD_ECHO")
        return False
    if near2 <= PIVOT_STOP_CM:
        reportStop("OBJECT_AHEAD" if near2 <= STOP_CM else "MORE_TURN_CLEARANCE_NEEDED")
        return False
    # Stopped directional checks remain; this pivot uses timing, not heading.
    power2 = checkedAutoTurnPower()
    microsoftSteerWheels(-200 if left8 else 200, min(power2, 12) if smoothAutonomousDrive() else power2)
    finished4 = waitForAvoidanceTurn(300 if smoothAutonomousDrive() else Math.round(RIGHT_TURN_MS / 2 * TURN_SPEED / AVOID_TURN_SPEED))
    setWheels(0, 0)
    indicatingLeft = False
    indicatingRight = False
    headlights()
    if not finished4 or not running:
        return False
    # Compass is disabled; retain the established accepted timed-turn outcome.
    lastPivotWeak = False
    if not running:
        return False
    # Disabled compass always returns -1000; unreachable retry removed for space.
    return waitWhileRunning(40)
def scanForClearDirection(skipFront: bool = False):
    global running, dockMode, hazards, stopReason, scanContextHeading, remoteManual, followModeSelected, detourCruiseUntil, nextAutoWatchAt
    setWheels(0, 0)
    if not running or followEnabled:
        return False
    dockMode = 4
    hazards = False
    stopReason = "SCANNING_FOR_EXIT"
    ahead4 = stopAndCheck()
    if not running:
        return False
    if ahead4 <= 0:
        reportStop("NO_FORWARD_ECHO")
        return False
    if ahead4 <= STOP_CM:
        reportStop("OBJECT_AHEAD")
        return False
    if not skipFront and ahead4 > requiredExitClearance():
        resumeAfterExitScan(ahead4)
        return True
    if ahead4 <= PIVOT_STOP_CM:
        reportStop("MORE_TURN_CLEARANCE_NEEDED")
        return False
    contextRange = ahead4
    # v2.22: heading context for exit memory (stopped, motors 0,0).
    scanContextHeading = scanEntryHeading()
    if bothFailedDirectionsCooling(contextRange, scanContextHeading):
        reportStop("ESCAPE_BOTH_DIRECTIONS_COOLING")
        return False
    preferredLeft = preferredExitLeft(contextRange)
    # v2.39: one optional, checked differential arc before the legacy fan.
    # Ordinary front-clear cruising remains unchanged; this is an exit search.
    if autonomousEnabled and not remoteManual and not followModeSelected and ahead4 >= 60:
        arc = tryAutonomousExitArc(preferredLeft)
        if not running or arc == -1:
            return False
        if arc >= 60:
            rememberCheckedExit(contextRange, preferredLeft)
            resumeAfterExitScan(arc)
            detourCruiseUntil = input.running_time() + 1000
            nextAutoWatchAt = input.running_time() + 12000
            return True
        if arc == -2:
            # An unsuccessful curve may still change heading/position. Start
            # a NEW local fan context, not fictional old cardinal directions.
            ahead4 = stopAndCheck()
            if not running:
                return False
            if ahead4 <= 0:
                reportStop("NO_FORWARD_ECHO")
                return False
            if ahead4 <= STOP_CM:
                reportStop("OBJECT_AHEAD")
                return False
            contextRange = ahead4
            scanContextHeading = scanEntryHeading()
            if bothFailedDirectionsCooling(contextRange, scanContextHeading):
                reportStop("ESCAPE_BOTH_DIRECTIONS_COOLING")
                return False
            preferredLeft = preferredExitLeft(contextRange)
    position = 0
    # Two half-turn steps toward the preferred side; four across to the
    # opposite side; two back toward the starting heading if neither works.
    # Every step stops for fresh sonar. Never drive while searching.
    step = 0
    while step < 8 and running:
        left9 = preferredLeft if step < 2 or step >= 6 else not preferredLeft
        if not checkedEscapePivot(left9):
            return False
        # v2.22: a verified weak pivot did not look in a new direction;
        # do not advance position or record a failure for it.
        weak = lastPivotWeak
        if not weak:
            position += -1 if left9 else 1
        ahead4 = stopAndCheck()
        if not running:
            return False
        if ahead4 <= 0:
            reportStop("NO_FORWARD_ECHO")
            return False
        if ahead4 <= STOP_CM:
            reportStop("OBJECT_AHEAD")
            return False
        if ahead4 <= PIVOT_STOP_CM:
            reportStop("MORE_TURN_CLEARANCE_NEEDED")
            return False
        if ahead4 > requiredExitClearance() and (not skipFront or position != 0):
            if position != 0:
                rememberCheckedExit(contextRange, position < 0)
            resumeAfterExitScan(ahead4)
            detourCruiseUntil = input.running_time() + 1000
            nextAutoWatchAt = input.running_time() + 12000
            return True
        if not weak and step == 1:
            rememberExitChoice(contextRange, preferredLeft, False)
        if not weak and step == 5:
            rememberExitChoice(contextRange, not preferredLeft, False)
        step += 1
    dockMode = 0
    return False
# One bounded extension of a failed exit scan: four small stopped/checking
# turns. No recursion, no additional reverse, and no new background motor task.
def retryBlockedTurns():
    global running, dockMode, hazards, stopReason, detourCruiseUntil, nextAutoWatchAt, scanContextHeading, indicatingLeft, indicatingRight, lastPivotWeak
    setWheels(0, 0)
    if not running or followEnabled:
        return False
    dockMode = 4
    hazards = False
    stopReason = "RETRYING_TURNS"
    left10 = False
    contextRange2 = 0
    allWeak = True
    attempt3 = 0
    while attempt3 < 4 and running:
        if not waitWhileRunning(500):
            return False
        before = stopAndCheck()
        if not running:
            return False
        if before <= 0:
            reportStop("NO_FORWARD_ECHO")
            return False
        if before <= PIVOT_STOP_CM:
            reportStop("OBJECT_AHEAD" if before <= STOP_CM else "MORE_TURN_CLEARANCE_NEEDED")
            return False
        if before > requiredExitClearance():
            if contextRange2 > 0:
                rememberCheckedExit(contextRange2, left10)
            resumeAfterExitScan(before)
            detourCruiseUntil = input.running_time() + 1000
            nextAutoWatchAt = input.running_time() + 12000
            return True
        if contextRange2 == 0:
            contextRange2 = before
            scanContextHeading = scanEntryHeading()
            if bothFailedDirectionsCooling(contextRange2, scanContextHeading):
                reportStop("ESCAPE_BOTH_DIRECTIONS_COOLING")
                return False
            left10 = preferredExitLeft(contextRange2)
        indicatingLeft = left10
        indicatingRight = not left10
        headlights()
        if not waitWhileRunning(80):
            return False
        # A new object may have entered during the pre-turn signal.
        live = currentDistance()
        if live <= 0:
            reportStop("NO_FORWARD_ECHO")
            return False
        if live <= PIVOT_STOP_CM:
            reportStop("OBJECT_AHEAD" if live <= STOP_CM else "MORE_TURN_CLEARANCE_NEEDED")
            return False
        beforeHeading5 = compassReadStopped() if compassReady else -1
        power3 = checkedAutoTurnPower()
        microsoftSteerWheels(-200 if left10 else 200, min(power3, 12) if smoothAutonomousDrive() else power3)
        finished5 = waitForAvoidanceTurn(210 if smoothAutonomousDrive() else Math.round(FOLLOW_SEARCH_TURN_MS * TURN_SPEED / AVOID_TURN_SPEED))
        setWheels(0, 0)
        indicatingLeft = False
        indicatingRight = False
        headlights()
        if not finished5 or not running:
            return False
        # v2.22: verify; one bounded retry if weak.
        delta5 = compassVerifyPivot(left10, beforeHeading5)
        if not running:
            return False
        if delta5 != -1000 and delta5 < 12:
            serial.write_line("COMPASS,VERIFY_RETRY," + str(("LEFT" if left10 else "RIGHT")) + "," + str(Math.round(delta5)))
            if currentDistance() > PIVOT_STOP_CM:
                microsoftSteerWheels(-200 if left10 else 200, COMPASS_TURN_POWER)
                waitForAvoidanceTurn(COMPASS_PULSE_MS)
                setWheels(0, 0)
                waitWhileRunning(80)
                delta5 = compassVerifyPivot(left10, beforeHeading5)
                if not running:
                    return False
            if delta5 != -1000 and delta5 < 12:
                serial.write_line("COMPASS,VERIFY_WEAK," + str(("LEFT" if left10 else "RIGHT")) + "," + str(Math.round(delta5)))
                lastPivotWeak = True
            else:
                lastPivotWeak = False
        else:
            lastPivotWeak = False
        # Unavailable compass (-1000) counts as accepted (v2.21 behaviour).
        if delta5 == -1000 or delta5 >= 12:
            allWeak = False
        after2 = stopAndCheck()
        if not running:
            return False
        if after2 <= 0:
            reportStop("NO_FORWARD_ECHO")
            return False
        if after2 <= PIVOT_STOP_CM:
            reportStop("OBJECT_AHEAD" if after2 <= STOP_CM else "MORE_TURN_CLEARANCE_NEEDED")
            return False
        if after2 > requiredExitClearance():
            rememberCheckedExit(contextRange2, left10)
            resumeAfterExitScan(after2)
            detourCruiseUntil = input.running_time() + 1000
            nextAutoWatchAt = input.running_time() + 12000
            return True
        attempt3 += 1
    # v2.22: do not blame a direction the robot never verified turning to.
    if running and not allWeak:
        rememberExitChoice(contextRange2, left10, False)
    return False
def findExitOrStop(skipFront2: bool = False):
    global running
    if scanForClearDirection(skipFront2) or not running:
        return
    if retryBlockedTurns() or not running:
        return
    # Reverse only after the bounded checked searches fail.
    if not reverseAndRecheck() or not running:
        return
    if not scanForClearDirection() and running:
        if not retryBlockedTurns() and running:
            reportStop("NO_CLEAR_EXIT")
def handleObstacleRetry():
    global obstacleRecoveryRequested, nnEscapeIndication
    if not obstacleRecoveryRequested:
        return
    executeObstacleRetry()
    nnEscapeIndication = False
def executeObstacleRetry():
    global sadRecheckEpisodes, sadCruiseEvidenceSince, sadCruiseEvidenceSequence, gentleAvoidRequested, queuedExitReason, stallScanOnlyRequested, obstacleRecoveryRequested, running, hazards, dockMode, followModeSelected, followEnabled, remoteManual
    if sadRecheckPolicyActive():
        # This is a limit on repeated RECHECK episodes, not a forward travel
        # quota. No automatic reverse/restart is armed by this new fault.
        if sadRecheckEpisodes >= SAD_RECHECK_LIMIT:
            reportStop("SAD_RECHECK_LIMIT")
            return
        sadRecheckEpisodes += 1
        sadCruiseEvidenceSince = -1
        sadCruiseEvidenceSequence = -1
    detour = gentleAvoidRequested
    gentleAvoidRequested = False
    reason6 = queuedExitReason
    queuedExitReason = ""
    scanOnly = stallScanOnlyRequested
    stallScanOnlyRequested = False
    resetStallWatch()
    obstacleRecoveryRequested = False
    running = True
    hazards = False
    dockMode = 4
    setWheels(0, 0)
    if not waitWhileRunning(150 if detour else 1000):
        return
    if detour:
        performGentleAvoidance()
        return
    if reason6 == "NO_FORWARD_ECHO":
        attempt4 = 0
        while attempt4 < 3 and running:
            checked = stopAndCheck()
            if not running:
                return
            if checked > 0:
                if checked <= STOP_CM:
                    reportStop("OBJECT_AHEAD")
                elif checked > requiredExitClearance():
                    resumeAfterExitScan(checked)
                else:
                    findExitOrStop()
                return
            attempt4 += 1
        if running:
            reportStop("NO_FORWARD_ECHO")
        return
    # Compass removed: continue into bounded sonar/timed route checks.
    # The measured front is not a usable route: fall through to the
    # existing bounded checked-direction search, never a blind reverse.
    if scanOnly and reason6 == "POSSIBLY_STUCK" and sadRecheckPolicyActive():
        # The old scan-only path unconditionally skipped the current heading,
        # forcing a pivot even when two NEW stopped echoes still show a usable
        # forward route. Recheck front first; no wheel movement is measured.
        checkedFront = stopAndCheck()
        if not running:
            return
        if checkedFront <= 0:
            reportStop("NO_FORWARD_ECHO")
            return
        if checkedFront <= STOP_CM:
            reportStop("OBJECT_AHEAD")
            return
        if checkedFront <= PIVOT_STOP_CM:
            reportStop("SAD_RECHECK_UNSAFE")
            return
        if checkedFront > requiredExitClearance():
            resumeAfterExitScan(checkedFront)
            serial.write_line("SAD,FRONT_RECHECK_CLEAR,NO_PIVOT")
            queueBLE("SAD,FRONT_RECHECK_CLEAR,NO_PIVOT")
            return
    if scanOnly:
        # An unchanged echo is NOT evidence that blind reversing is safe.
        # Skip the original forward heading and look for another exit.
        if not scanForClearDirection(True) and running:
            if not retryBlockedTurns() and running:
                reportStop("NO_CLEAR_DETOUR" if reason6 == "COLLISION_RISK" else "POSSIBLY_STUCK_NO_EXIT")
        return
    if reason6 == "BYPASS_REBLOCKED" and bothRecentExitSidesFailed(bypassReplanContext):
        # Both sides were checked recently in similar context: do not
        # endlessly retry the same pair. Existing reverse gates/limit win.
        if reverseAndRecheck() and running:
            if not scanForClearDirection(True) and running:
                if not retryBlockedTurns() and running:
                    reportStop("NO_CLEAR_EXIT")
        return
    findExitOrStop(reason6 == "BYPASS_REBLOCKED")
# Sonar-only heuristic: no encoder, current sensor or actual speed measurement.
# Only moderate-range echoes during ordinary roaming are useful evidence.
def checkForPossibleStall():
    global stallWatchSequence, stallWatchUpdatedAt, stallWatchStartedAt, stallWatchRange, stallWatchSamples, stallScanOnlyRequested, progressLastPower, progressEvidenceAt, progressEvidenceCount, progressEvidenceSpan, progressEvidenceDelta10, progressEvidenceRate10
    now7 = input.running_time()
    if sadRecheckPolicyActive() and now7 < sadStuckCooldownUntil:
        resetStallWatch()
        return
    distance14 = currentDistance()
    # Immediate sonar safety is still handled BEFORE this optional observer.
    if not running or followEnabled or recovering or dockMode == 4 or remoteManual or startupPending or startupWarning or compassPreparing or compassTurnBusy or aiParking or stopReason != "FORWARD_REQUESTED_UNVERIFIED" or lastMotorLeft < 30 or lastMotorLeft != lastMotorRight or distance14 <= NAV_CLEAR_CM or distance14 > 90:
        resetStallWatch()
        return
    if sonarSequence == stallWatchSequence:
        return
    if (stallWatchUpdatedAt >= 0 and now7 - stallWatchUpdatedAt > 250) or (progressLastPower >= 0 and progressLastPower != lastMotorLeft):
        resetStallWatch()
    stallWatchSequence = sonarSequence
    stallWatchUpdatedAt = now7
    progressLastPower = lastMotorLeft
    if len(progressRanges) >= 40:
        progressRanges.shift()
        progressTimes.shift()
    progressRanges.append(distance14)
    progressTimes.append(sonarUpdatedAt)
    while len(progressTimes) > 0 and now7 - progressTimes[0] > 2000:
        progressRanges.shift()
        progressTimes.shift()
    count = len(progressRanges)
    span = progressTimes[count - 1] - progressTimes[0]
    progressEvidenceAt = now7
    progressEvidenceCount = count
    progressEvidenceSpan = span
    progressEvidenceRate10 = Math.round((count - 1) * 10000 / span) if span > 0 else 0
    progressEvidenceDelta10 = 0
    if count < 12 or span < 1000:
        stallWatchStartedAt = -1
        stallWatchSamples = 0
        return
    group = Math.idiv(count, 3)
    firstSum = 0
    lastSum = 0
    smallest = progressRanges[0]
    largest = progressRanges[0]
    for index in range(count):
        smallest = min(smallest, progressRanges[index])
        largest = max(largest, progressRanges[index])
        if index < group:
            firstSum += progressRanges[index]
        if index >= count - group:
            lastSum += progressRanges[index]
    change = (lastSum - firstSum) / group
    progressEvidenceDelta10 = Math.round(change * 10)
    # Broad/noisy windows abstain, unchanged sonar is never proof of a stall.
    if abs(change) > 3 or largest - smallest > 8:
        stallWatchStartedAt = -1
        stallWatchSamples = 0
        return
    if stallWatchStartedAt < 0:
        stallWatchStartedAt = now7
        stallWatchRange = distance14
        stallWatchSamples = 1
        return
    stallWatchSamples += 1
    # 3.5s flat evidence AFTER initial >=1s trend window; not an emergency gate.
    if now7 - stallWatchStartedAt >= 3500 and stallWatchSamples >= 35:
        queueRoamingExitScan("POSSIBLY_STUCK")
        if obstacleRecoveryRequested:
            stallScanOnlyRequested = True
def queueGentleAvoidance():
    global autonomousEnabled, recentDetours, lastDetourAt, detourResumeFollow, gentleAvoidRequested, obstacleRecoveryRequested, hazards, dockMode
    resumeFollow = followEnabled and not autonomousEnabled
    now8 = input.running_time()
    recentDetours = recentDetours + 1 if now8 - lastDetourAt <= 12000 else 1
    lastDetourAt = now8
    # Preserve the active-run state when reporting a repeated-route fault;
    # reporting CHECKING_DETOUR first used to disarm the delayed escape.
    if recentDetours >= 4:
        reportStop("REPEATED_DETOUR_FAILURE")
        return
    reportStop("CHECKING_DETOUR")
    detourResumeFollow = resumeFollow
    gentleAvoidRequested = True
    obstacleRecoveryRequested = True
    hazards = False
    dockMode = 4
def performGentleAvoidance():
    global followEnabled, followTargetLocked, followCruising
    resumeFollow2 = detourResumeFollow
    if scanForClearDirection(True) or (running and retryBlockedTurns()):
        if resumeFollow2 and running:
            followEnabled = True
            followTargetLocked = False
            followCruising = False
        return
    if running:
        reportStop("NO_CLEAR_DETOUR")
def faultLetter():
    if stopReason == "NO_FORWARD_ECHO":
        return "E"
    if closeLetterFault(stopReason) or stopReason == "C_SEARCH_NO_EXIT" or stopReason == "C_SEARCH_INTERRUPTED":
        return "C"
    if stopReason == "RECOVERY_LIMIT" or stopReason == "RUN_LIMIT" or (blockedRouteFault(stopReason) and escapeAttemptCount >= MAX_ESCAPE_ATTEMPTS):
        return "L"
    if stopReason == "POSSIBLY_STUCK_NO_EXIT":
        return "T"
    return "R"
# This is run by the shared sonar sampler, not a scrolling display task.
# v2.26: sudden drops above 10cm no longer request early detours.
def checkForwardHazard(previous2: number, measured2: number):
    global running
    # Browser manual is operator-controlled; AUTO and legacy rules are unchanged.
    if browserSession and remoteManual:
        return
    if (running or remoteManual) and (lastMotorLeft != 0 or lastMotorRight != 0) and measured2 <= 0:
        if remoteManual:
            if browserSession:
                remoteDriveStep()
            else:
                remoteHalt("REMOTE_NO_ECHO")
        else:
            reportStop("NO_FORWARD_ECHO")
        return
    if (running or remoteManual) and lastMotorLeft != lastMotorRight and measured2 > 0 and measured2 <= STOP_CM:
        if remoteManual:
            remoteHalt("REMOTE_OBJECT_AHEAD")
        else:
            reportStop("TURN_CLEARANCE")
        return
    if not running or lastMotorLeft <= 0 or lastMotorRight <= 0:
        return
    if measured2 <= 0:
        if followEnabled:
            loseFollowTarget()
        else:
            queueRoamingExitScan("NO_FORWARD_ECHO")
    elif measured2 <= STOP_CM:
        reportStop("OBJECT_AHEAD")
# Sample even while parked, so the screen is always live.
# A pause after each sample keeps sonar pings at least 60 ms apart.

def on_forever4():
    global sonarDistance, sonarUpdatedAt, sonarSequence
    previous3 = currentDistance()
    sonarDistance = tpbot_ultrasonic(SonarUnit.Centimeters, SONAR_MAX_CM)
    sonarUpdatedAt = input.running_time()
    sonarSequence += 1
    checkForwardHazard(previous3, sonarDistance)
    if remoteManual:
        remoteDriveStep()
    observeCollisionRisk()
    observeAdaptivePower()
    observeSadCruiseEvidence()
    checkForPossibleStall()
    applyFrontSpeedLimit()
    basic.pause(SONAR_INTERVAL_MS)
basic.forever(on_forever4)

# Default state screen. Double B selects the alternate rounded speed view.

# v2.50: display-only requests. No motor, sound, flash or blocking animation calls.
def requestPipFace(kind: number, milliseconds: number):
    global pipFaceKind, pipFaceUntil
    pipFaceKind = kind
    pipFaceUntil = input.running_time() + min(1000, max(0, milliseconds))
def renderPipFace(kind2: number):
    rows: List[number] = [0, 10, 0, 14, 0]
    if kind2 == 1:
        rows = [0, 20, 0, 14, 0]
    elif kind2 == 2:
        rows = [0, 5, 0, 14, 0]
    elif kind2 == 3:
        rows = [0, 10, 0, 17, 14]
    elif kind2 == 4:
        rows = [0, 10, 0, 14, 17]
    elif kind2 == 5:
        rows = [0, 0, 10, 14, 0]
    elif kind2 == 6:
        rows = [0, 27, 27, 0, 14]
    basic.clear_screen()
    for faceY in range(5):
        for faceX in range(5):
            if rows[faceY] & (1 << (4 - faceX)):
                led.plot_brightness(faceX, faceY, 255)
def renderRouteEyes():
    if indicatingLeft:
        renderPipFace(1)
    elif indicatingRight:
        renderPipFace(2)
    elif input.running_time() < pipFaceUntil and pipFaceKind == 4:
        renderPipFace(4)
    elif personalityMode == "CALM":
        renderPipFace(0)
    else:
        # Comparison of choices only: glances are NOT new wheel/sonar commands.
        renderPipFace(1 if Math.idiv(input.running_time(), 350) % 2 == 0 else 2)

def idleDecorationsAllowed():
    # Pure eligibility check: no motion, arming or automatic restart authority.
    return logoControlsAllowed() and not (browserSession or playModeActive or aiParking or hazards or browserArmRequested)

def on_forever5():
    global running
    if compassPreparing:
        # Do not leave a stale happy/looking face visible during calibration.
        basic.show_string("C", 0)
        basic.pause(50)
        return
    if startupWarning:
        secondsLeft = max(1, Math.ceil((startupEndsAt - input.running_time()) / 1000))
        basic.show_number(secondsLeft, 0)
    elif recovering:
        basic.show_arrow(ArrowNames.SOUTH, 0)
    elif closeSearchPending:
        basic.show_string("C", 0)
    elif showHazardWarning():
        if Math.idiv(input.running_time(), 800) % 2 == 0:
            basic.show_icon(IconNames.NO, 0)
        else:
            basic.show_string(faultLetter(), 0)
    elif hazardEscapePending:
        # Keep the reason letter visible throughout the bounded retry wait.
        basic.show_string(faultLetter(), 0)
    elif browserSignal == 1:
        basic.show_arrow(ArrowNames.WEST, 0)
    elif browserSignal == 2:
        basic.show_arrow(ArrowNames.EAST, 0)
    elif remoteManual:
        basic.show_string("M", 0)
    elif aiParking:
        basic.show_string("P", 0)
    elif dockMode == 4 or followSearchBusy:
        renderRouteEyes()
    elif not running and input.running_time() < personalityFeedbackUntil and input.running_time() < pipFaceUntil:
        renderPipFace(pipFaceKind)
    elif input.running_time() < motorPowerDisplayUntil:
        basic.show_number(activeSpeedLevel(), 100)
    elif showMph:
        requestedPower = lastMotorLeft if running and lastMotorLeft > 0 and lastMotorLeft == lastMotorRight else 0
        metresPerSecond = (CELL_CM / 100) / (FORWARD_MS / 1000) * requestedPower / CALIBRATION_SPEED
        wholeSpeed = Math.round(metresPerSecond * 2.23694)
        basic.show_number(wholeSpeed, 0)
    elif playModeActive:
        renderPlayPersonality()
    elif not running:
        if idleDecorationsAllowed() and not quietMode:
            renderPlayPersonality()
        else:
            basic.show_icon(IconNames.SQUARE, 0)
    elif followEnabled:
        if lastMotorLeft > 0 and lastMotorRight > 0:
            basic.show_string("F", 0)
        else:
            basic.show_icon(IconNames.SMALL_DIAMOND, 0)
    elif input.running_time() < pipFaceUntil and not indicatingLeft and not indicatingRight and not reverseCommanded():
        renderPipFace(pipFaceKind)
    elif indicatingLeft:
        basic.show_arrow(ArrowNames.WEST, 0)
    elif indicatingRight:
        basic.show_arrow(ArrowNames.EAST, 0)
    else:
        basic.show_arrow(ArrowNames.NORTH, 0)
    basic.pause(50)
basic.forever(on_forever5)

def tryTimedHazardEscape():
    global hazardEscapePending, hazards, running, recovering, dockMode, stopReason, recoveryAttempts, totalRecoveries, hazardEscapeUsed, REVERSE_SPEED, detourCruiseUntil, nextAutoWatchAt
    if not hazardEscapePending or running or not hazards or hazardEscapeSince < 0 or input.running_time() - hazardEscapeSince < ROUTE_RETRY_MS:
        return
    # Consume this timer before waiting. A valid failed route may schedule
    # the next try, but never beyond the twenty-burst episode limit.
    closeObjectReverse = stopReason == "OBJECT_AHEAD" or stopReason == "CLOSE_OBJECT_RETRY" or stopReason == "REVERSE_TARGET_NOT_REACHED"
    hazardEscapePending = False
    distance15 = currentDistance()
    if distance15 <= 0:
        reportStop("NO_FORWARD_ECHO")
        return
    if escapeAttemptCount >= MAX_ESCAPE_ATTEMPTS:
        reportStop("RECOVERY_LIMIT")
        return
    running = True
    hazards = False
    recovering = True
    dockMode = 4
    stopReason = "TIMED_HAZARD_ESCAPE"
    setWheels(0, 0)
    headlights()
    if not waitWhileRunning(200):
        return
    distance15 = currentDistance()
    if distance15 <= 0:
        reportStop("NO_FORWARD_ECHO")
        return
    if closeObjectReverse and distance15 <= STOP_CM:
        rememberApproachContext(distance15)
        if not running:
            return
        distance15 = currentDistance()
        if distance15 <= 0:
            reportStop("NO_FORWARD_ECHO")
            return
    # No rear sensor: bounded burst, interruptible by stop/missing echo/target.
    beginEscapeAttempt()
    recoveryAttempts += 1
    totalRecoveries += 1
    hazardEscapeUsed = True
    setWheels(-REVERSE_SPEED, -REVERSE_SPEED)
    serial.write_line("RECOVERY,REVERSE_COMMAND," + str(lastMotorLeft) + "," + str(lastMotorRight) + ",FRONT_CM," + str(currentDistance()) + ",TRIES," + str(escapeAttemptCount))
    finished6 = waitForReverseClearance(REVERSE_MS)
    setWheels(0, 0)
    recovering = False
    if not finished6 or not running:
        return
    checked2 = stopAndCheck()
    if not running:
        return
    if checked2 <= 0:
        reportStop("NO_FORWARD_ECHO")
        return
    serial.write_line("RECOVERY,RECHECK,FRONT_CM," + str(checked2) + ",TRIES," + str(escapeAttemptCount))
    if checked2 < REVERSE_CLEAR_CM:
        reportStop("RECOVERY_LIMIT" if escapeAttemptCount >= MAX_ESCAPE_ATTEMPTS else "REVERSE_TARGET_NOT_REACHED")
        return
    if checked2 <= PIVOT_STOP_CM:
        reportStop("MORE_TURN_CLEARANCE_NEEDED")
        return
    if not scanForClearDirection(True) and running:
        if not retryBlockedTurns() and running:
            reportStop("ESCAPE_FAILED")
    if running:
        detourCruiseUntil = input.running_time() + 1000
        nextAutoWatchAt = input.running_time() + 12000
def autoResumeRoaming():
    global running, autonomousEnabled, followEnabled, followTargetLocked, followCruising, followLastRange, followSearchRequested, followSearchBusy, followSearchReference, indicatingLeft, indicatingRight, autoWatching, autoCloseSince, clearCruiseSince, roamStepStartedAt, dockMode, nextAutoWatchAt, stopReason
    if not running or not autonomousEnabled:
        return
    setWheels(0, 0)
    followEnabled = False
    followTargetLocked = False
    followCruising = False
    followLastRange = 0
    followSearchRequested = False
    followSearchBusy = False
    followSearchReference = 0
    indicatingLeft = False
    indicatingRight = False
    autoWatching = False
    autoCloseSince = -1
    clearCruiseSince = -1
    roamStepStartedAt = -1
    dockMode = 0
    nextAutoWatchAt = input.running_time() + 12000
    stopReason = "AUTO_EXPLORING"
    queueBLE("AUTO,EXPLORE")
# Parking is a commanded motor-off hold, NOT a mechanical wheel lock.
# The controller chooses engagement at the emergency front boundary and may
# release only this hold after fresh stable clearance and a stopped recheck.
# v2.30: automatic parking hold removed; no callers.
def engageAIParking():
    pass
# v2.30: no automatic parking/resume behaviour
def aiParkingStep():
    return False
def autonomousChoiceStep():
    global autonomousEnabled, running, followEnabled, followTargetLocked, followCruising, followLastRange, followSearchRequested, followSearchBusy, autoWatching, autoWatchDeadline, autoLastTargetAt, autoCloseSince, stopReason
    if not autonomousEnabled or not running or bypassActive or hazards or recovering or obstacleRecoveryRequested or dockMode == 4 or startupWarning:
        return
    # S.A.D. does not periodically park to watch or silently select Follow.
    # Live sonar/risk workers and checked obstacle recovery remain active.
    if sadContinuous:
        if followEnabled:
            autoResumeRoaming()
        return
    now9 = input.running_time()
    if not followEnabled:
        if now9 >= nextAutoWatchAt:
            setWheels(0, 0)
            followEnabled = True
            followTargetLocked = False
            followCruising = False
            followLastRange = 0
            followSearchRequested = False
            followSearchBusy = False
            autoWatching = True
            autoWatchDeadline = now9 + 3000
            autoLastTargetAt = now9
            autoCloseSince = -1
            stopReason = "AUTO_WATCHING"
            queueBLE("AUTO,WATCH")
        return
    if followTargetLocked:
        autoWatching = False
        autoLastTargetAt = now9
        distance16 = currentDistance()
        if not followCruising and lastMotorLeft == 0 and lastMotorRight == 0 and distance16 > 0 and distance16 < FOLLOW_START_CM:
            if autoCloseSince < 0:
                autoCloseSince = now9
            if now9 - autoCloseSince >= 8000:
                autoResumeRoaming()
        else:
            autoCloseSince = -1
        return
    autoCloseSince = -1
    # Let one bounded left/right search finish before leaving follow mode.
    if followSearchRequested or followSearchBusy:
        return
    if (autoWatching and now9 >= autoWatchDeadline) or (not autoWatching and now9 - autoLastTargetAt >= 4000):
        autoResumeRoaming()

def on_forever6():
    # Browser countdown is stationary and serviced by its own bounded worker.
    if browserSession and not remoteManual:
        basic.pause(20)
        return
    if playModeActive and not playBodyRequest:
        setWheels(0, 0)
        basic.pause(30)
        return
    global startupScanning, manualStartRequested, remoteManual, remoteNeedsRelease
    global running, startupPending, startupWarning, startupEndsAt, stopReason, compassPreparing, compassReady, dockMode, followEnabled, nextAutoWatchAt, autoWatching, autoCloseSince, followModeSelected, sadCruisePrime, learnRequested, dockRequested, startRequested, comeRequested, recoveryAttempts, totalRecoveries, hazardEscapePending, hazardEscapeUsed, escapeAttemptCount, recentExitFailures, lastExitTroubleAt, clearCruiseSince, nextFollowAccelerationAt, hazards
    if remoteManual:
        remoteDriveStep()
        basic.pause(20)
        return
    if aiParkingStep():
        basic.pause(30)
        return
    if processNeuralDrivingRequest():
        return
    if closeSearchPending and not running:
        tryCloseLetterSearch()
        basic.pause(30)
        return
    if hazardEscapePending and not running and hazardEscapeSince >= 0 and input.running_time() - hazardEscapeSince >= ROUTE_RETRY_MS:
        tryTimedHazardEscape()
        return
    if obstacleRecoveryRequested:
        handleObstacleRetry()
        return
    if startupPending:
        # Explicit A/app start arms this path; every start gets the countdown.
        startupPending = False
        startupWarning = True
        startupEndsAt = input.running_time() + 5000
        stopReason = "STARTUP_COUNTDOWN"
        running = True
        setWheels(0, 0)
        # No compass calibration or heading acquisition on startup.
        if not waitWhileRunning(5000):
            startupWarning = False
            return
        startupWarning = False
        startupScanning = True
        initialScan = scanPlace()
        startupScanning = False
        if not running:
            return
        dockMode = 0
        if len(initialScan) != 4:
            reportStop("STARTUP_SCAN_FAILED")
            return
        # An explicit successfully scanned start begins a new finite recovery budget.
        recoveryAttempts = 0
        totalRecoveries = 0
        escapeAttemptCount = 0
        hazardEscapeUsed = False
        recentExitFailures = 0
        lastExitTroubleAt = -30000
        clearCruiseSince = -1
        nextFollowAccelerationAt = 0
        hazards = False
        # scanPlace approximately returns to its initial heading.
        clearMap()
        if playBodyRequest:
            runPlayGesture()
            return
        if manualStartRequested:
            manualStartRequested = False
            remoteManual = True
            remoteNeedsRelease = True
            running = False
            stopReason = "REMOTE_READY"
            setWheels(0, 0)
            queueBLE("CONTROL,MANUAL,READY,RELEASE_WITH_DRIVE_S")
            return
        followEnabled = followModeSelected
        nextAutoWatchAt = input.running_time() + 12000
        autoWatching = False
        autoCloseSince = -1
        stopReason = "RUNNING"
        sadCruisePrime = autonomousEnabled and sadContinuous and not followModeSelected
    autonomousChoiceStep()
    if followEnabled:
        followWatchStep()
        return
    if learnRequested:
        learnRequested = False
        dockRequested = False
        startRequested = False
        comeRequested = False
        learnHome()
        return
    if dockRequested:
        dockRequested = False
        startRequested = False
        comeRequested = False
        searchForHome()
        return
    if comeRequested:
        comeRequested = False
        startRequested = False
        comeCloser()
        return
    if startRequested:
        startRequested = False
        recoveryAttempts = 0
        totalRecoveries = 0
        hazardEscapePending = False
        hazardEscapeUsed = False
        escapeAttemptCount = 0
        recentExitFailures = 0
        lastExitTroubleAt = -30000
        clearCruiseSince = -1
        nextFollowAccelerationAt = 0
        hazards = False
        dockMode = 0
        clearMap()
        stopReason = "RUNNING"
        running = True
        followEnabled = followModeSelected
        sadCruisePrime = autonomousEnabled and sadContinuous and not followModeSelected
        nextAutoWatchAt = input.running_time() + 12000
        autoWatching = False
        autoCloseSince = -1
        headlights()
    autonomousChoiceStep()
    if running and followEnabled:
        followWatchStep()
        return
    if running:
        roamCruiseStep()
    basic.pause(30)
basic.forever(on_forever6)

# v2.50 original PLAY behaviour adapted to Pip's limited sensing.
def renderPlayPersonality():
    nowPlay = input.running_time()
    if nowPlay < pipFaceUntil:
        renderPipFace(pipFaceKind)
    elif nowPlay % 5000 < 120:
        renderPipFace(5)
    elif personalityMode == "CALM":
        renderPipFace(0)
    elif personalityMode == "PLAYFUL":
        phasePlay = Math.idiv(nowPlay, 650) % 6
        if phasePlay == 0 or phasePlay == 4:
            renderPipFace(1)
        elif phasePlay == 2:
            renderPipFace(2)
        elif phasePlay == 5:
            renderPipFace(3)
        else:
            renderPipFace(6)
    else:
        renderPipFace(1 if Math.idiv(nowPlay, 900) % 2 == 0 else 2)
def playContextValid(epoch: number):
    return bleConnected and playModeActive and playBodyEnabled and playBodyRequest and playMotionAuthorised and running and controlEpoch == epoch and not remoteManual and not hazards and not hazardEscapePending and not obstacleRecoveryRequested and not startupPending and not startupWarning and not compassPreparing and not flashBusy
def playPulse(leftPlay: bool, durationPlay: number, epochPlay: number):
    global indicatingLeft, indicatingRight
    if not playContextValid(epochPlay):
        return False
    distancePlay = currentDistance()
    if distancePlay <= 0:
        reportStop("NO_FORWARD_ECHO")
        return False
    if distancePlay < PLAY_CLEAR_CM:
        reportStop("PLAY_CLEARANCE")
        return False
    indicatingLeft = leftPlay
    indicatingRight = not leftPlay
    requestPipFace(1 if leftPlay else 2, 300)
    headlights()
    microsoftSteerWheels(-200 if leftPlay else 200, PLAY_PULSE_POWER)
    pulseEnds = input.running_time() + durationPlay
    while playContextValid(epochPlay) and input.running_time() < pulseEnds:
        distancePlay = currentDistance()
        if distancePlay <= 0:
            reportStop("NO_FORWARD_ECHO")
            return False
        if distancePlay < PLAY_CLEAR_CM:
            reportStop("PLAY_CLEARANCE")
            return False
        basic.pause(10)
    setWheels(0, 0)
    indicatingLeft = False
    indicatingRight = False
    headlights()
    return playContextValid(epochPlay)
def runPlayGesture():
    global playBodyEnabled, playBodyRequest, playMotionAuthorised, running, stopReason, indicatingLeft, indicatingRight
    gestureEpoch = controlEpoch
    # Exactly one queued demo after the common five-second countdown + scan.
    if not playModeActive or not playBodyEnabled or not playBodyRequest or not running:
        return
    stopReason = "PLAY_DEMO"
    playMotionAuthorised = True
    # Timed pulses are uncalibrated commands, NOT measured angles/return-to-centre.
    completedPlay = playPulse(True, 60, gestureEpoch)
    if completedPlay:
        completedPlay = playPulse(False, 120, gestureEpoch)
    if completedPlay:
        completedPlay = playPulse(True, 60, gestureEpoch)
    setWheels(0, 0)
    # A cancellation or fault must retain its own state and reason.
    if controlEpoch != gestureEpoch or not running or not playModeActive:
        return
    playMotionAuthorised = False
    playBodyRequest = False
    playBodyEnabled = False
    indicatingLeft = False
    indicatingRight = False
    running = False
    if completedPlay:
        stopReason = "PLAY_READY"
        requestPipFace(4 if playNoReaction else 3, 700)
        queueBLE("PLAY,DONE,BODY,OFF,MOTION,UNMEASURED")
    else:
        # Never leave an authorised/requested movement hanging after a refusal.
        reportStop("PLAY_CANCELLED")
def handlePlayCommand(commandPlay: str):
    global personalityMode, playModeActive, playBodyEnabled, playBodyRequest, playTriggerCount, playNoReaction, startupPending, autonomousEnabled, sadContinuous, followModeSelected, stopReason
    if commandPlay == "PERSONALITY,CALM" or commandPlay == "PERSONALITY,CURIOUS" or commandPlay == "PERSONALITY,PLAYFUL":
        personalityMode = commandPlay.substr(12)
        queueBLE("PERSONALITY," + personalityMode)
        return True
    if commandPlay == "APP,PLAY":
        playEntryEpoch = controlEpoch
        bleStopAll()
        # Do not re-arm a mode if a newer STOP/cancellation occurred while
        # the existing stop/diagnostic path yielded.
        if controlEpoch != playEntryEpoch + 1:
            return True
        autonomousEnabled = False
        sadContinuous = False
        followModeSelected = False
        playModeActive = True
        stopReason = "PLAY_READY"
        requestPipFace(6, 700)
        queueBLE("CONTROL,PLAY,BODY,OFF")
        return True
    if commandPlay == "PLAY,BODY,OFF":
        bleStopAll()
        queueBLE("PLAY,STOPPED,BODY,OFF")
        return True
    if commandPlay == "PLAY,BODY,ON":
        if not playModeActive or running or startupPending or startupWarning or playBodyRequest:
            queueBLE("PLAY,SELECT_PLAY_WHILE_STOPPED")
        else:
            playBodyEnabled = True
            queueBLE("PLAY,BODY,ARMED,ONE_SHOT,SUPERVISED_CLEAR_AREA_REQUIRED")
        return True
    if commandPlay == "PLAY,WIGGLE" or commandPlay == "PLAY,NO":
        if not playModeActive or not playBodyEnabled or running or startupPending or startupWarning or playBodyRequest or not bleConnected:
            queueBLE("PLAY,DEMO_NOT_ARMED")
        else:
            playNoReaction = commandPlay == "PLAY,NO"
            playBodyRequest = True
            startupPending = True
            queueBLE("PLAY,COUNTDOWN_THEN_SCAN,ONE_DEMO")
        return True
    if commandPlay == "PLAY,HELLO" or commandPlay == "PLAY,SAD":
        if playModeActive and not running and not startupPending:
            playTriggerCount += 1
            if commandPlay == "PLAY,SAD":
                requestPipFace(4, 700)
            else:
                requestPipFace(3 if playTriggerCount % 2 == 0 else 6, 700)
            queueBLE("PLAY,FACE_ONLY")
        else:
            queueBLE("PLAY,SELECT_PLAY_WHILE_STOPPED")
        return True
    return False

# Manual BLE driving is opt-in and holds motors only with a live heartbeat.
# A timeout/safety stop requires release (DRIVE,S) before another press.
def remoteHalt(reason7: str, requireRelease: bool = True):
    global remoteUnknownSince, remotePressurePercent
    remoteUnknownSince = -1
    remotePressurePercent = 100
    global remoteDirection, remoteBrakeUntil, remoteThrottleSince, remotePivotSince, remoteRampAt, remoteDirectionSince, remoteNeedsRelease, remoteApplying, indicatingLeft, indicatingRight, stopReason
    diagnosticLeft2 = lastMotorLeft
    diagnosticRight2 = lastMotorRight
    diagnosticFront2 = currentDistance()
    remoteDirection = ""
    remoteBrakeUntil = -1
    remoteThrottleSince = -1
    remotePivotSince = -1
    remoteRampAt = -1000
    remoteDirectionSince = -1
    remoteNeedsRelease = requireRelease
    remoteApplying = False
    indicatingLeft = False
    indicatingRight = False
    setWheels(0, 0)
    stopReason = reason7
    queueBLE("REMOTE," + reason7)
    recordStopDiagnostic(reason7, diagnosticFront2, diagnosticLeft2, diagnosticRight2)
def applyRemotePair(left11: number, right4: number, immediate: bool = False):
    global remoteRampAt, remoteApplying
    now10 = input.running_time()
    oldLeft = max(-100, min(100, lastMotorLeft))
    oldRight = max(-100, min(100, lastMotorRight))
    if lastMotorLeft == -101:
        oldLeft = 0
        oldRight = 0
    if not immediate:
        step2 = (20 if remoteBrakeUntil >= 0 else 10) if now10 - remoteRampAt >= 60 else 0
        left11 = oldLeft + max(-step2, min(step2, left11 - oldLeft))
        right4 = oldRight + max(-step2, min(step2, right4 - oldRight))
        if step2 > 0:
            remoteRampAt = now10
    # Trigger reductions cap immediately after the ordinary upward ramp.
    if browserSession:
        browserCap = Math.idiv(min(driveSpeed, 100 if remoteDirection == "F" else (REMOTE_REVERSE_POWER if remoteDirection == "B" else AVOID_TURN_SPEED)) * remotePressurePercent, 100)
        left11 = max(-browserCap, min(browserCap, left11))
        right4 = max(-browserCap, min(browserCap, right4))
    # Legacy distance reductions remain; browser manual uses the selected ceiling.
    distance17 = currentDistance()
    forwardCap = driveSpeed if browserSession else min(driveSpeed, roamingApproachPower(distance17))
    if remoteDirection == "FL" or remoteDirection == "FR":
        forwardCap = min(forwardCap, 40)
    if left11 > 0:
        left11 = min(left11, forwardCap)
    if right4 > 0:
        right4 = min(right4, forwardCap)
    remoteApplying = True
    setWheels(left11, right4)
    remoteApplying = False
def remoteCommand(direction4: str):
    global remoteManual, bleConnected, remoteNeedsRelease, remoteDirection, remoteDirectionSince, remoteThrottleSince, remotePivotSince, remoteBrakeUntil, remoteLastCommandAt
    if not remoteManual or not bleConnected:
        queueBLE("REMOTE,SELECT_MANUAL")
        return
    if direction4 == "S":
        ordinaryForwardRelease = not remoteNeedsRelease and remoteDirection.char_at(0) == "F" and lastMotorLeft > 0 and lastMotorRight > 0 and currentDistance() > STOP_CM
        remoteNeedsRelease = False
        remoteDirection = ""
        remoteDirectionSince = -1
        remoteThrottleSince = -1
        remotePivotSince = -1
        if ordinaryForwardRelease:
            remoteBrakeUntil = input.running_time() + 480
            remoteLastCommandAt = input.running_time()
            remoteDriveStep()
        else:
            remoteHalt("REMOTE_READY", False)
        return
    if direction4 != "F" and direction4 != "FL" and direction4 != "FR" and direction4 != "B" and direction4 != "L" and direction4 != "R":
        return
    if remoteNeedsRelease:
        return
    now11 = input.running_time()
    if (remoteDirection != "" or remoteBrakeUntil >= 0) and now11 - remoteLastCommandAt >= REMOTE_TIMEOUT_MS:
        remoteHalt("REMOTE_TIMEOUT")
        return
    # Forward steering changes must not refill the reverse/pivot timers.
    if direction4 == "B":
        if remoteDirection != "B":
            remoteThrottleSince = now11
    else:
        remoteThrottleSince = -1
    if direction4 == "L" or direction4 == "R":
        if remoteDirection != "L" and remoteDirection != "R":
            remotePivotSince = now11
    else:
        remotePivotSince = -1
    if remoteDirection != direction4:
        remoteDirectionSince = now11
    remoteBrakeUntil = -1
    remoteDirection = direction4
    remoteLastCommandAt = now11
    remoteDriveStep()
def remoteDriveStep():
    global remoteManual, stopReason, indicatingLeft, indicatingRight, remoteUnknownSince
    if not remoteManual:
        return
    now12 = input.running_time()
    if remoteDirection == "" and remoteBrakeUntil < 0:
        setWheels(0, 0)
        return
    if now12 - remoteLastCommandAt >= REMOTE_TIMEOUT_MS:
        remoteHalt("REMOTE_TIMEOUT")
        return
    if browserSession and not browserManualDriveAllowed():
        remoteHalt("REMOTE_STALE_CONTROL")
        return
    distance18 = currentDistance()
    if distance18 <= 0:
        if browserSession and input.running_time() - sonarUpdatedAt <= 200 and remoteUnknownSince < 0 and not remoteNeedsRelease:
            remoteUnknownSince = now12
        if not browserManualDriveAllowed():
            remoteHalt("REMOTE_NO_ECHO")
            return
    if not browserSession and distance18 > 0 and distance18 <= STOP_CM:
        remoteHalt("REMOTE_OBJECT_AHEAD")
        return
    if remoteBrakeUntil >= 0:
        if distance18 <= STOP_CM or now12 >= remoteBrakeUntil or (lastMotorLeft <= 10 and lastMotorRight <= 10):
            remoteHalt("REMOTE_READY", False)
            return
        # No new acceleration while coasting down from an ordinary release.
        applyRemotePair(max(0, lastMotorLeft - 20), max(0, lastMotorRight - 20))
        stopReason = "REMOTE_BRAKING"
        return
    left12 = 0
    right5 = 0
    if remoteDirection.char_at(0) == "F":
        left12 = driveSpeed if browserSession else min(driveSpeed, roamingApproachPower(distance18))
        left12 = Math.idiv(left12 * remotePressurePercent, 100)
        right5 = left12
        if len(remoteDirection) == 2:
            if distance18 <= BYPASS_CONTINUE_CM:
                remoteHalt("REMOTE_CURVE_CLEARANCE")
                return
            left12 = min(left12, 40)
            right5 = left12
            pair = microsoftSteeringPair(-45 if remoteDirection == "FL" else 45, left12)
            left12 = pair[0]
            right5 = pair[1]
    elif remoteDirection == "B":
        if not browserSession and now12 - remoteThrottleSince >= REMOTE_REVERSE_MS:
            remoteHalt("REMOTE_REVERSE_LIMIT")
            return
        left12 = -Math.idiv(min(driveSpeed, REMOTE_REVERSE_POWER) * remotePressurePercent, 100)
        right5 = left12
    else:
        if not browserSession and distance18 > 0 and distance18 <= PIVOT_STOP_CM:
            remoteHalt("REMOTE_TURN_CLEARANCE")
            return
        if not browserSession and now12 - remotePivotSince >= REMOTE_TURN_MS:
            remoteHalt("REMOTE_TURN_LIMIT")
            return
        power4 = Math.idiv(min(driveSpeed, AVOID_TURN_SPEED) * remotePressurePercent, 100)
        pair2 = microsoftSteeringPair(-200 if remoteDirection == "L" else 200, power4)
        left12 = pair2[0]
        right5 = pair2[1]
    # Trigger + stick curves retain F/B lease, caps and reverse policy.
    if browserSession and (remoteDirection == "F" or remoteDirection == "B"):
        pair = microsoftSteeringPair(remoteSteering, left12)
        left12 = pair[0]
        right5 = pair[1]
    # Stop at zero before changing a wheel's sign; no sudden reverse kick.
    if (left12 < 0 and lastMotorLeft > 0) or (left12 > 0 and lastMotorLeft < 0) or (right5 < 0 and lastMotorRight > 0) or (right5 > 0 and lastMotorRight < 0):
        applyRemotePair(0, 0, True)
    else:
        applyRemotePair(left12, right5)
    indicatingLeft = remoteDirection == "L" or remoteDirection == "FL"
    indicatingRight = remoteDirection == "R" or remoteDirection == "FR"
    stopReason = "REMOTE_" + remoteDirection
def handleAppCommand(command3: str):
    if handlePlayCommand(command3):
        return True
    global manualStartRequested
    global remoteManual, stopReason, autonomousEnabled, sadContinuous, followModeSelected, startupPending
    if command3 == "APP,MANUAL":
        manualEntryEpoch = controlEpoch
        bleStopAll()
        if controlEpoch != manualEntryEpoch + 1:
            return True
        manualStartRequested = True
        startupPending = True
        stopReason = "REMOTE_START_PENDING"
        queueBLE("CONTROL,MANUAL,COUNTDOWN_THEN_SCAN")
        return True
    if command3 == "APP,AUTO" or command3 == "APP,FOLLOW":
        autoEntryEpoch = controlEpoch
        bleStopAll()
        if controlEpoch != autoEntryEpoch + 1:
            return True
        autonomousEnabled = command3 == "APP,AUTO"
        sadContinuous = command3 == "APP,AUTO"
        followModeSelected = command3 == "APP,FOLLOW"
        startupPending = True
        queueBLE("CONTROL,AUTO" if autonomousEnabled else "CONTROL,FOLLOW")
        if autonomousEnabled:
            queueBLE("NAV,SAD_CONTINUOUS")
        return True
    if command3.substr(0, 6) == "LEVEL,":
        if len(command3) == 7 and command3.char_at(6) >= "1" and command3.char_at(6) <= "5":
            selectSpeedLevel(parse_float(command3.char_at(6)))
        else:
            queueBLE("ERROR,LEVEL_1_TO_5")
        return True

    if command3.substr(0, 6) == "DRIVE,":
        if len(command3) == 7 or command3 == "DRIVE,FL" or command3 == "DRIVE,FR":
            remoteCommand(command3.substr(6))
        return True
    return False
# ---------- BLUETOOTH LOW ENERGY UART ----------
# Queue, rather than transmit, from navigation/scan functions.
def queueBLE(line: str):
    # Compatibility call sites retained; no radio, no queue and no transmission.
    return

def bleStopAll():
    global remoteUnknownSince, remotePressurePercent, browserAutoMode, browserSignal
    browserAutoMode = False
    browserSignal = 0
    remoteUnknownSince = -1
    remotePressurePercent = 100
    global browserSession, browserArmRequested, browserSpeedRequested
    browserSpeedRequested = 0
    browserSession = False
    browserArmRequested = False
    # Physical A+B and every existing full-stop path also cancel queued work.
    while len(eventDeferredCommands) > 0:
        eventDeferredCommands.shift()
    global manualStartRequested
    manualStartRequested = False
    global compassChoiceAttempted, compassTurnBusy, remoteManual, remoteBrakeUntil, remoteRampAt, remoteThrottleSince, remotePivotSince, remoteDirection, remoteApplying, remoteNeedsRelease, aiParking, aiParkClearSince, aiParkClearSamples, adaptiveForwardPower, adaptiveFailureUntil, adaptiveUncertainUntil, lastCheckedExitRange, lastCheckedExitHeading, sensorExportActive, obstacleRecoveryRequested, startupPending, startupWarning, stopReason, startRequested, comeRequested, dockRequested, learnRequested, callArmed, bPending, dockMode, hazards
    diagnosticLeft3 = lastMotorLeft
    diagnosticRight3 = lastMotorRight
    diagnosticFront3 = currentDistance()
    compassChoiceAttempted = False
    compassTurnBusy = False
    # Explicit user/mode stop starts a new run budget; navigation stops do not.
    resetSadRecheckState()
    remoteManual = False
    remoteBrakeUntil = -1
    remoteRampAt = -1000
    remoteThrottleSince = -1
    remotePivotSince = -1
    remoteDirection = ""
    remoteApplying = False
    remoteNeedsRelease = False
    aiParking = False
    aiParkClearSince = -1
    aiParkClearSamples = 0
    finishEscapeAttempt("CANCELLED")
    adaptiveForwardPower = 25
    adaptiveFailureUntil = 0
    adaptiveUncertainUntil = 0
    clearAdaptiveEvidence()
    lastCheckedExitRange = 0
    lastCheckedExitHeading = -1
    sensorExportActive = False
    obstacleRecoveryRequested = False
    startupPending = False
    startupWarning = False
    stopReason = "USER_STOP"
    startRequested = False
    comeRequested = False
    dockRequested = False
    learnRequested = False
    callArmed = False
    bPending = False
    dockMode = 0
    hazards = False
    stopExploring()
    led.stop_animation()
    recordStopDiagnostic("USER_STOP",
        diagnosticFront3,
        diagnosticLeft3,
        diagnosticRight3)




# BLE writes may block. Only this background task performs transmission.
# A dropped or congested link can lose telemetry; it is not a safety sensor.



# ---------- INTERNAL FLASH LOG / BOOT RESTORE ----------
def initialiseScanStorage():
    global flashReady, settingsRestored, nextSensorRecordId, nextScanId, nextScanSlot, savedScanCount
    
    def on_log_full():
        global flashFull
        flashFull = True
        queueBLE("FLASH,FULL")
        serial.write_line("FLASH FULL: existing scans kept; new scans are RAM/BLE only")
    datalogger.on_log_full(on_log_full)
    
    datalogger.include_timestamp(FlashLogTimeStampFormat.NONE)
    datalogger.mirror_to_serial(False)
    rowCount = datalogger.get_number_of_rows()
    if rowCount == 0:
        datalogger.set_column_titles("pip_schema",
            "scan_id",
            "time_ms",
            "front_cm",
            "right_cm",
            "back_cm",
            "left_cm",
            "similar_scan_id",
            "sensor_data",
            "nn_data")
        flashReady = True
        return
    # Never erase somebody else's data or append to an unknown schema.
    header = datalogger.get_rows(0, 1).replace("\ufeff", "").trim()
    if header != "pip_schema,scan_id,time_ms,front_cm,right_cm,back_cm,left_cm,similar_scan_id" and header != "pip_schema,scan_id,time_ms,front_cm,right_cm,back_cm,left_cm,similar_scan_id,sensor_data,nn_data":
        flashReady = False
        serial.write_line("FLASH: unknown log format preserved; scans remain in RAM")
        return
    flashReady = True
    # Read backwards in bounded-size blocks: sensor rows must not crowd
    # scan records out of the 144-entry restored scan history.
    restored: List[number] = []
    end = rowCount
    while end > 1 and (len(restored) < MAX_SAVED_SCANS * 6 or not settingsRestored):
        first3 = max(1, end - 32)
        lines = datalogger.get_rows(first3, end - first3).trim().split("\n")
        row = len(lines) - 1
        while row >= 0 and (len(restored) < MAX_SAVED_SCANS * 6 or not settingsRestored):
            fields = lines[row].trim().split(",")
            if not settingsRestored and len(fields) >= 10 and fields[0] == "PIPCFG1":
                restorePreferenceRow(fields[8])
            if len(fields) >= 10 and fields[0] == "PIPS2":
                sensorId = parse_float(fields[1])
                if sensorId > 0:
                    nextSensorRecordId = max(nextSensorRecordId, sensorId + 1)
            if len(restored) < MAX_SAVED_SCANS * 6 and len(fields) >= 8 and fields[0] == "PIP1":
                id3 = parse_float(fields[1])
                timestamp = parse_float(fields[2])
                distances = [parse_float(fields[3]),
                    parse_float(fields[4]),
                    parse_float(fields[5]),
                    parse_float(fields[6])]
                valid = id3 > 0 and timestamp >= 0
                for d in range(4):
                    if not (distances[d] >= 0 and distances[d] <= 500):
                        valid = False
                if valid:
                    restored.append(id3)
                    restored.append(timestamp)
                    for e in range(4):
                        restored.append(distances[e])
                    nextScanId = max(nextScanId, id3 + 1)
            row -= 1
        end = first3
    record2 = Math.idiv(len(restored), 6) - 1
    while record2 >= 0:
        base7 = nextScanSlot * 6
        for f in range(6):
            scanMemory[base7 + f] = restored[record2 * 6 + f]
        nextScanSlot = (nextScanSlot + 1) % MAX_SAVED_SCANS
        savedScanCount = min(MAX_SAVED_SCANS, savedScanCount + 1)
        record2 -= 1
    serial.write_line("RESTORED," + str(savedScanCount))
def neuralDrivingActive():
    global followEnabled, running
    if startupWarning or recovering or hazardEscapePending or showHazardWarning():
        return False
    if nnEscapeIndication and (obstacleRecoveryRequested or (running and dockMode == 4)):
        return True
    if bypassActive and running and not followEnabled and lastMotorLeft > 0 and lastMotorLeft == lastMotorRight:
        return True
    if not running or followEnabled or hazards or lastMotorLeft <= 0 or lastMotorLeft != lastMotorRight:
        return False
    if userSpeedControl:
        return False
    distance19 = currentDistance()
    normal = baseFrontPowerLimit(distance19)
    if lastMotorLeft <= adaptiveForwardPower and adaptiveForwardPower < roamingApproachPower(distance19):
        return True
    stuckActive = neuralStuckConfirmed() and input.running_time() < nnCautionUntil and lastMotorLeft <= nnCautionPower and nnCautionPower < normal
    earlyActive = earlyRiskConfirmed() and input.running_time() < earlyCautionUntil and lastMotorLeft <= earlyCautionPower and earlyCautionPower < normal
    collisionActive = collisionRiskConfirmed() and input.running_time() < collisionCautionUntil and lastMotorLeft <= collisionCautionPower and collisionCautionPower < normal
    return stuckActive or earlyActive or collisionActive
# ---------- AUTONOMY EXPRESSIONS ----------

# Local behaviour coordination, not a newly trained policy. Navigation and
# physical/sensor STOP remain the only motor authority; this layer cannot arm,
# restart, change speed, request a scan or trigger a body gesture.
def selectAutonomyMood():
    if not running or startupPending or startupWarning or startupScanning or compassPreparing or hazards or hazardEscapePending or obstacleRecoveryRequested or recovering:
        return "CALM"
    if currentDistance() <= FOLLOW_START_CM or reverseCommanded():
        return "CALM"
    if followEnabled or indicatingLeft or indicatingRight or compassTurnBusy or dockMode == 4:
        return "CURIOUS"
    if currentDistance() < 60 or recentExitFailures > 0 or escapeAttemptCount > 0:
        return "CURIOUS"
    # Slow expression cycle during clear ordinary cruising, not a motor plan.
    phaseMood = Math.idiv(max(0, input.running_time() - autonomyRunSince), 12000) % 3
    if phaseMood == 1:
        return "PLAYFUL"
    if phaseMood == 2:
        return "CALM"
    return "CURIOUS"

def updateAutonomyExpression():
    global autonomyRunSince, autonomyFaceNextAt, personalityMode
    if not running or startupWarning or startupPending or startupScanning:
        autonomyRunSince = -1
        autonomyFaceNextAt = 0
        if not personalitySelectedByLogo:
            personalityMode = "CALM"
        return
    if autonomyRunSince < 0:
        autonomyRunSince = input.running_time()
    if not personalitySelectedByLogo:
        personalityMode = selectAutonomyMood()
    # Faces never pre-empt stop/fault/countdown/calibration/turn/reverse screens.
    if hazards or hazardEscapePending or obstacleRecoveryRequested or recovering or compassPreparing or compassTurnBusy or dockMode == 4 or followEnabled or indicatingLeft or indicatingRight or reverseCommanded() or currentDistance() <= FOLLOW_START_CM:
        return
    if lastMotorLeft <= 0 or lastMotorRight <= 0:
        return
    if input.running_time() < autonomyFaceNextAt or input.running_time() < pipFaceUntil:
        return
    autonomyFaceNextAt = input.running_time() + 4000
    requestPipFace(6 if personalityMode == "PLAYFUL" else (0 if personalityMode == "CALM" else 3), 650)

def on_forever9():
    updateAutonomyExpression()
    basic.pause(120)
basic.forever(on_forever9)

# Network sensing/inference runs in a separate yielding task; navigation validates queued requests.
def nnUnit(value: number):
    return max(0, min(1, value))
def neuralStuckConfirmed():
    return False
# Legacy interlock compatibility; no model.
def clearEarlyRisk():
    global earlyRiskWindows, earlyRiskSince, earlyRiskUpdatedAt, earlyRiskRange, earlyClosingRate, earlyTimeToPathMs, earlyCautionUntil, earlyScanRequested
    earlyRiskWindows = 0
    earlyRiskSince = -1
    earlyRiskUpdatedAt = -1
    earlyRiskRange = 0
    earlyClosingRate = 0
    earlyTimeToPathMs = 0
    earlyCautionUntil = 0
    earlyScanRequested = False
def earlyRiskConfirmed():
    now13 = input.running_time()
    return earlyRiskWindows >= 2 and earlyRiskSince >= 0 and earlyRiskUpdatedAt >= 0 and now13 - earlyRiskUpdatedAt <= 1800 and earlyClosingRate >= 2 and earlyTimeToPathMs >= 2000 and earlyTimeToPathMs <= 12000
# v2.26: no pre-10cm closing-trend avoidance.
def considerEarlyRisk(first4: number, last4: number, spanMs: number, validFraction: number, forwardFraction: number):
    clearEarlyRisk()
def processNeuralDrivingRequest():
    global nnScanRequested, earlyScanRequested, collisionScanRequested, running, stallScanOnlyRequested, nnEscapeIndication, earlyRiskCooldownUntil, collisionCooldownUntil
    if bypassActive and not continuousSadRouteActive():
        nnScanRequested = False
        earlyScanRequested = False
        collisionScanRequested = False
        return False
    if not nnScanRequested and not earlyScanRequested and not collisionScanRequested:
        return False
    collisionRequest = collisionScanRequested
    collisionScanRequested = False
    stuckRequest = nnScanRequested
    earlyRequest = earlyScanRequested
    nnScanRequested = False
    earlyScanRequested = False
    now14 = input.running_time()
    distance20 = currentDistance()
    if not running or followEnabled or followModeSelected or hazards or recovering or dockMode == 4 or obstacleRecoveryRequested or startupWarning or startupPending or distance20 <= (PIVOT_STOP_CM if collisionRequest else NAV_CLEAR_CM) or lastMotorLeft < (20 if collisionRequest else 30) or lastMotorLeft != lastMotorRight:
        return False
    stuckValid = stuckRequest and not (sadRecheckPolicyActive() and now14 < sadStuckCooldownUntil) and neuralStuckConfirmed() and now14 - nnEvidenceUpdatedAt <= 1200 and distance20 <= 90 and abs(distance20 - nnEvidenceRange) <= 3
    earlyValid = earlyRequest and earlyRiskConfirmed() and earlyRiskWindows >= 3 and now14 - earlyRiskSince >= 1800 and now14 - earlyRiskUpdatedAt <= 1200 and distance20 <= 180 and abs(distance20 - earlyRiskRange) <= 8
    collisionValid = collisionRequest and collisionRiskConfirmed() and distance20 > COLLISION_CHECK_CM and distance20 <= 160 and abs(distance20 - collisionEvidenceRange) <= 12
    if not stuckValid and not earlyValid and not collisionValid:
        return False
    # Request a stopped, checked direction only. Existing navigation retains
    # all safety/retry limits; no new reversing permission is introduced.
    queueRoamingExitScan("COLLISION_RISK" if collisionValid else ("POSSIBLY_STUCK" if stuckValid else "EARLY_PATH_RISK"))
    if obstacleRecoveryRequested:
        stallScanOnlyRequested = True
        nnEscapeIndication = True
        earlyRiskCooldownUntil = now14 + 10000
        collisionCooldownUntil = now14 + 10000
        serial.write_line("AICTRL,COLLISION_CHECK_REQUEST" if collisionValid else ("NNCTRL,CHECKED_SCAN_REQUEST" if stuckValid else "NNCTRL,EARLY_CHECK_REQUEST"))
    return True
def observeNeuralSensors():
    global lastUsbIdentityAt, nnWindowAt, nnSamples, nnForwardSamples, nnPowerSum, nnFirstRange, nnValidSamples, nnLastRange, nnRangeSum, nnVariationSum, nnPreviousX, nnPreviousY, nnPreviousZ, nnPreviousAccelValid, nnTiltSum, nnScore
    now15 = input.running_time()
    # Read-only desktop monitoring can discover firmware even when USB was
    # attached after boot. No USB driving command receiver is introduced.
    if now15 - lastUsbIdentityAt >= 5000:
        serial.write_line("AI," + AI_NAME + ",VERSION," + AI_VERSION)
        lastUsbIdentityAt = now15
    x2 = input.acceleration(Dimension.X)
    y2 = input.acceleration(Dimension.Y)
    z = input.acceleration(Dimension.Z)
    distance21 = currentDistance()
    forward = running and lastMotorLeft > 0 and lastMotorRight > 0 and lastMotorLeft == lastMotorRight
    if nnWindowAt < 0:
        nnWindowAt = now15
    nnSamples += 1
    if forward:
        nnForwardSamples += 1
        nnPowerSum += lastMotorLeft / 100
    if distance21 > 0:
        if nnValidSamples == 0:
            nnFirstRange = distance21
        nnValidSamples += 1
        nnLastRange = distance21
        nnRangeSum += distance21
    if nnPreviousAccelValid:
        nnVariationSum += abs(x2 - nnPreviousX) + abs(y2 - nnPreviousY) + abs(z - nnPreviousZ)
    nnPreviousX = x2
    nnPreviousY = y2
    nnPreviousZ = z
    nnPreviousAccelValid = True
    nnTiltSum += abs(x2) + abs(y2)
    # Requested motor powers are NOT measured wheel speeds.
    serial.write_line("SENSORRAW," + str(now15) + "," + str(x2) + "," + str(y2) + "," + str(z) + "," + str(distance21) + "," + str(lastMotorLeft) + "," + str(lastMotorRight) + "," + str((1 if running else 0)) + "," + str((1 if followEnabled else 0)) + "," + stopReason)
    if nnSamples >= 10 and now15 - nnWindowAt >= 900:
        features = [nnUnit(nnPowerSum / nnSamples),
            nnUnit(abs(nnLastRange - nnFirstRange) / 20),
            nnUnit(nnVariationSum / max(1, nnSamples - 1) / 600),
            nnUnit(nnTiltSum / nnSamples / 1500),
            nnValidSamples / nnSamples,
            nnUnit(nnRangeSum / max(1, nnValidSamples) / 180),
            nnForwardSamples / nnSamples]
        # The proposal gate cannot change trim, increase speed or reverse.
        nnScore = 0
        # Legacy sensor CSV compatibility only; not a model score
        considerEarlyRisk(nnFirstRange,
            nnLastRange,
            now15 - nnWindowAt,
            nnValidSamples / nnSamples,
            nnForwardSamples / nnSamples)
        line2 = "FEATUREWIN," + str(now15)
        for s in range(7):
            line2 += "," + str(Math.round(features[s] * 1000))
        line2 += "," + str(Math.round(nnScore * 1000)) + "," + str((1 if running else 0)) + "," + stopReason
        if len(nnRecentWindows) >= 60:
            nnRecentWindows.shift()
        nnRecentWindows.append(line2)
        serial.write_line(line2)
        if running:
            queueInternalSensorRecord(x2, y2, z, distance21, features)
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
        nnPreviousAccelValid = False
serial.set_baud_rate(115200)
serial.write_line("AI," + AI_NAME + ",VERSION," + AI_VERSION)

def on_forever10():
    observeNeuralSensors()
    basic.pause(100)
basic.forever(on_forever10)

def queueInternalSensorRecord(x3: number, y3: number, z2: number, distance22: number, features2: List[number]):
    global flashReady, nextSensorRecordId, droppedSensorRows
    if not flashReady or flashFull or len(features2) != 7:
        return
    id4 = nextSensorRecordId
    nextSensorRecordId += 1
    sensor = "" + str(x3) + ":" + str(y3) + ":" + str(z2) + ":" + str(ambientLightLevel) + ":" + str(lastMotorLeft) + ":" + str(lastMotorRight) + ":" + str((1 if running else 0)) + ":" + str((1 if followEnabled else 0)) + ":" + stopReason
    neural = "" + str(Math.round(nnScore * 1000))
    for t in range(7):
        neural += ":" + str(Math.round(features2[t] * 1000))
    row2 = "" + str(id4) + "," + str(input.running_time()) + "," + str(distance22) + "," + sensor + "," + neural
    if len(pendingSensorRows) >= 60:
        pendingSensorRows.shift()
        droppedSensorRows += 1
    pendingSensorRows.append(row2)
# Shared ten-column encoder only; callers retain their parked/busy interlocks.
# Equivalent log schema/values, factored to preserve scarce native code space.
# Eligibility shared only by the existing sensor and escape flash writers.
def eventFlashAllowed():
    return not flashBusy and flashReady and not flashFull and not running and not closeSearchPending and not startRequested and not obstacleRecoveryRequested and not hazardEscapePending and not startupPending and not startupWarning and lastMotorLeft == 0 and lastMotorRight == 0

def logInternalEvent(schema: str, recordId: number, timeMs: number, frontCm: number, sensorData: str, nnData: str):
    datalogger.log(datalogger.create_cv("pip_schema", schema),
        datalogger.create_cv("scan_id", recordId),
        datalogger.create_cv("time_ms", timeMs),
        datalogger.create_cv("front_cm", frontCm),
        datalogger.create_cv("right_cm", ""),
        datalogger.create_cv("back_cm", ""),
        datalogger.create_cv("left_cm", ""),
        datalogger.create_cv("similar_scan_id", ""),
        datalogger.create_cv("sensor_data", sensorData),
        datalogger.create_cv("nn_data", nnData))

def flushOneParkedSensor():
    global flashReady, flashBusy, flashFull
    if not eventFlashAllowed() or len(pendingSensorRows) == 0:
        return
    fields2 = pendingSensorRows[0].split(",")
    if len(fields2) != 5:
        pendingSensorRows.shift()
        return
    flashBusy = True
    logInternalEvent("PIPS2", datalogger.get_number_of_rows(), parse_float(fields2[1]), parse_float(fields2[2]), fields2[3], fields2[4])
    flashBusy = False
    if not flashFull:
        pendingSensorRows.shift()
def internalSensorCsv(fields3: List[str]):
    if len(fields3) < 10 or fields3[0] != "PIPS2":
        return ""
    sensor2 = fields3[8].split(":")
    neural2 = fields3[9].split(":")
    if len(sensor2) != 9 or len(neural2) != 8:
        return ""
    return "SENSOR," + fields3[1] + "," + fields3[2] + "," + sensor2[0] + "," + sensor2[1] + "," + sensor2[2] + "," + fields3[3] + "," + sensor2[3] + "," + sensor2[4] + "," + sensor2[5] + "," + neural2[0] + "," + sensor2[6] + "," + sensor2[7] + "," + sensor2[8] + "," + neural2.slice(1).join(",")
# ---------- DEFERRED FLASH WRITER ----------
def flushOneParkedScan():
    global flashReady, flashBusy, flashFull
    if flashBusy or not flashReady or flashFull or len(pendingFlashRows) == 0 or closeSearchPending or closeSearchBusy or lastMotorLeft != 0 or lastMotorRight != 0:
        return
    fields5 = pendingFlashRows[0].split(",")
    if len(fields5) != 7:
        pendingFlashRows.shift()
        return
    flashBusy = True
    datalogger.log(datalogger.create_cv("pip_schema", "PIP1"),
        datalogger.create_cv("scan_id", parse_float(fields5[0])),
        datalogger.create_cv("time_ms", parse_float(fields5[1])),
        datalogger.create_cv("front_cm", parse_float(fields5[2])),
        datalogger.create_cv("right_cm", parse_float(fields5[3])),
        datalogger.create_cv("back_cm", parse_float(fields5[4])),
        datalogger.create_cv("left_cm", parse_float(fields5[5])),
        datalogger.create_cv("similar_scan_id", parse_float(fields5[6])))
    flashBusy = False
    if not flashFull:
        pendingFlashRows.shift()

def on_forever11():
    flushPreferences()
    flushOneParkedEscape()
    flushOneParkedScan()
    flushOneParkedSensor()
    basic.pause(20)
basic.forever(on_forever11)

# Escape audit records share the existing ten-column flash format. They are
# queued, never written during motion, retry waits or startup. No auto erase.
def queueEscapeEvent(event: str, side2: str):
    global nextEscapeEventId, droppedEscapeRows
    row3 = "" + str(nextEscapeEventId) + "," + str(input.running_time()) + "," + str(currentDistance()) + "," + event + ":" + str(escapeAttemptCount) + ":" + side2
    nextEscapeEventId += 1
    if len(pendingEscapeRows) >= 120:
        pendingEscapeRows.shift()
        droppedEscapeRows += 1
    pendingEscapeRows.append(row3)
def beginEscapeAttempt():
    global escapeAttemptCount, escapeAttemptActive
    finishEscapeAttempt("FAILED")
    escapeAttemptCount += 1
    escapeAttemptActive = True
    queueEscapeEvent("START", "NONE")
def finishEscapeAttempt(event2: str):
    global escapeAttemptActive
    if not escapeAttemptActive:
        return
    queueEscapeEvent(event2, "NONE")
    escapeAttemptActive = False
def flushOneParkedEscape():
    global flashReady, flashBusy, flashFull
    if not eventFlashAllowed() or len(pendingEscapeRows) == 0:
        return
    fields6 = pendingEscapeRows[0].split(",")
    if len(fields6) != 4:
        pendingEscapeRows.shift()
        return
    flashBusy = True
    logInternalEvent("PIPE1", parse_float(fields6[0]), parse_float(fields6[1]), parse_float(fields6[2]), fields6[3], "" + str(droppedEscapeRows))
    flashBusy = False
    if not flashFull:
        pendingEscapeRows.shift()
# Collision-risk assistance is a bounded sonar heuristic, not a trained
# collision detector. Ordinary 90/60cm avoidance and emergency stops remain.
def clearCollisionRisk():
    global collisionAnchorAt, collisionAnchorRange, collisionSampleAt, collisionWindows, collisionEvidenceAt, collisionEvidenceRange, collisionTimeToAvoidMs, collisionScanRequested, collisionCautionUntil
    collisionAnchorAt = -1
    collisionAnchorRange = 0
    collisionSampleAt = -1
    collisionWindows = 0
    collisionEvidenceAt = -1
    collisionEvidenceRange = 0
    collisionTimeToAvoidMs = 0
    collisionScanRequested = False
    collisionCautionUntil = 0
def collisionRiskConfirmed():
    now16 = input.running_time()
    return collisionWindows >= 2 and collisionEvidenceAt >= 0 and now16 - collisionEvidenceAt <= 800 and collisionTimeToAvoidMs > 0 and collisionTimeToAvoidMs <= 2500
# v2.26: no pre-10cm collision forecast avoidance.
def observeCollisionRisk():
    clearCollisionRisk()
# C recovery is a bounded checked rotation, NEVER blind continuous spinning.
# No turn is authorised until fresh front readings show >20cm clearance.
# Side/rear clearance is unknown; A/A+B cancel and any unsafe reading stops.
def tryCloseLetterSearch():
    global closeSearchPending, running, hazards, dockMode, closeClearSince, closeSearchBusy, stopReason, scanContextHeading, detourCruiseUntil, nextAutoWatchAt
    if not closeSearchPending or running or closeSearchSince < 0:
        return
    now17 = input.running_time()
    live2 = currentDistance()
    if live2 <= 0:
        closeSearchPending = False
        reportStop("NO_FORWARD_ECHO")
        return
    # v2.22: do not wait forever when pivoting is unsafe. Escalate to
    # the bounded reverse escape after 8s (still no pivot at <=20cm).
    # running=true is set so reportStop arms the hazard-escape reverse.
    if live2 <= PIVOT_STOP_CM and now17 - closeSearchSince > 8000:
        closeSearchPending = False
        running = True
        hazards = False
        dockMode = 4
        reportStop("MORE_TURN_CLEARANCE_NEEDED")
        return
    if live2 <= PIVOT_STOP_CM:
        closeClearSince = -1
        return
    if closeClearSince < 0:
        closeClearSince = now17
    if now17 - closeSearchSince < ROUTE_RETRY_MS or now17 - closeClearSince < 300:
        return
    closeSearchPending = False
    closeSearchBusy = True
    running = True
    hazards = False
    dockMode = 4
    stopReason = "C_CHECKING_FOR_EXIT"
    setWheels(0, 0)
    ahead5 = stopAndCheck()
    if not running:
        closeSearchBusy = False
        return
    if ahead5 <= 0:
        reportStop("NO_FORWARD_ECHO")
        return
    if ahead5 <= PIVOT_STOP_CM:
        reportStop("C_SEARCH_INTERRUPTED")
        return
    contextRange3 = ahead5
    scanContextHeading = scanEntryHeading()
    if bothFailedDirectionsCooling(ahead5, scanContextHeading):
        closeSearchBusy = False
        reportStop("ESCAPE_BOTH_DIRECTIONS_COOLING")
        return
    left13 = preferredExitLeft(ahead5)
    # Follow one direction, stopping for sonar after each small slow pivot.
    # At most eight steps, not an unbounded spin or a measured full circle.
    step3 = 0
    while step3 <= MAX_C_SEARCH_TURNS and running:
        if ahead5 > requiredExitClearance():
            if step3 > 0:
                rememberCheckedExit(contextRange3, left13)
            closeSearchBusy = False
            resumeAfterExitScan(ahead5)
            detourCruiseUntil = input.running_time() + 1000
            nextAutoWatchAt = input.running_time() + 12000
            return
        if step3 == MAX_C_SEARCH_TURNS:
            break
        if not checkedEscapePivot(left13):
            closeSearchBusy = False
            return
        ahead5 = stopAndCheck()
        if not running:
            closeSearchBusy = False
            return
        if ahead5 <= 0:
            reportStop("NO_FORWARD_ECHO")
            return
        if ahead5 <= PIVOT_STOP_CM:
            reportStop("C_SEARCH_INTERRUPTED")
            return
        step3 += 1
    if running:
        rememberExitChoice(contextRange3, left13, False)
        reportStop("C_SEARCH_NO_EXIT")
    closeSearchBusy = False
# Local outcome-based choice, not a new trained neural steering network.
def latestDirectionalOutcome(range6: number, left14: bool):
    if not (range6 > PIVOT_STOP_CM and range6 <= 180):
        return -1
    newestAt = -1
    outcome2 = -1
    now18 = input.running_time()
    queryHeading2 = compassStartHeading if compassTurnBusy else scanContextHeading
    base8 = 0
    while base8 < len(exitChoiceMemory):
        at = exitChoiceMemory[base8 + 3]
        age2 = now18 - at
        value2 = exitChoiceMemory[base8 + 2]
        storedHeading2 = exitChoiceMemory[base8 + 4]
        headingOk = queryHeading2 < 0 or storedHeading2 < 0 or abs(compassDelta(storedHeading2, queryHeading2)) <= 35
        if headingOk and age2 >= 0 and age2 <= 15000 and at >= newestAt and abs(exitChoiceMemory[base8] - range6) <= 10 and (exitChoiceMemory[base8 + 1] == 1) == left14 and (value2 == 0 or value2 == 1):
            newestAt = at
            outcome2 = value2
        base8 += 5
    return outcome2
def bothRecentExitSidesFailed(range7: number):
    return latestDirectionalOutcome(range7, True) == 0 and latestDirectionalOutcome(range7, False) == 0
# v2.26: no 75/85/90cm escalation. Clear means strictly >10cm.
def requiredExitClearance():
    return 10
# Short open-loop travel segments with front sonar throughout, NOT contour
# tracking or measured travel distance. No side/rear clearance is available.
def runBypassStep():
    global bypassActive, running, dockMode, stopReason, clearCruiseSince, sadCruisePrime, bypassMoveIssued, bypassSteps
    if not bypassActive or not running or followEnabled:
        return
    if continuousSadRouteActive():
        runContinuousSadRoute()
        return
    dockMode = 4
    stopReason = "BYPASS_CHECK"
    setWheels(0, 0)
    ahead6 = stopAndCheck()
    if not running:
        return
    if ahead6 <= 0:
        queueRoamingExitScan("NO_FORWARD_ECHO")
        return
    if ahead6 <= STOP_CM:
        reportStop("OBJECT_AHEAD")
        return
    # Entry and continuation have different thresholds. Do not discard a
    # route after every small drop from its original 75/85/90cm reading.
    keepClear = BYPASS_CONTINUE_CM if bypassSteps > 0 else requiredExitClearance()
    if ahead6 <= BYPASS_CONTINUE_CM or ahead6 <= keepClear:
        queueRoamingExitScan("BYPASS_REBLOCKED")
        return
    if wideExitCanCruise(ahead6):
        # No repeated timed motor bursts in freshly checked wide-open space.
        # Keep any short fixed detour cap; normal cruise ramps from current power.
        bypassActive = False
        dockMode = 0
        clearCruiseSince = -1
        sadCruisePrime = False
        stopReason = "OPEN_EXIT_CONTINUOUS"
        roamCruiseStep()
        return
    if bypassSteps >= MAX_BYPASS_STEPS or input.running_time() - bypassStartedAt >= 8000:
        bypassActive = False
        dockMode = 0
        clearCruiseSince = -1
        stopReason = "BYPASS_SEGMENT_FINISHED"
        return
    if requiredExitClearance() > BYPASS_CLEAR_CM and bypassSteps == 0:
        # A recently unreliable opening needs another stopped confirmation.
        confirmed2 = stopAndCheck()
        if not running:
            return
        if confirmed2 <= 0:
            queueRoamingExitScan("NO_FORWARD_ECHO")
            return
        if confirmed2 <= STOP_CM:
            reportStop("OBJECT_AHEAD")
            return
        if confirmed2 <= requiredExitClearance():
            queueRoamingExitScan("BYPASS_REBLOCKED")
            return
        ahead6 = confirmed2
    power5 = adaptiveRequestedPower(ahead6)
    if power5 <= 0:
        reportStop("OBJECT_AHEAD")
        return
    dockMode = 0
    cautious = requiredExitClearance() > BYPASS_CLEAR_CM
    stopReason = "BYPASS_STEP_CAUTIOUS" if cautious else "BYPASS_STEP"
    bypassMoveIssued = True
    setWheels(power5, power5)
    # Compensate the timed command envelope at higher powers. This does
    # NOT measure distance or guarantee the old travel distance.
    stepMs = max(80,
        Math.round((200 if cautious else BYPASS_STEP_MS) * BYPASS_POWER / max(BYPASS_POWER, power5)))
    until = input.running_time() + stepMs
    while running and bypassActive and input.running_time() < until:
        live3 = currentDistance()
        if live3 <= 0:
            queueRoamingExitScan("NO_FORWARD_ECHO")
            return
        if live3 <= STOP_CM:
            reportStop("OBJECT_AHEAD")
            return
        if live3 <= BYPASS_CONTINUE_CM:
            queueRoamingExitScan("BYPASS_REBLOCKED")
            return
        # Reductions (including a lower B setting) apply inside the burst.
        lower = adaptiveRequestedPower(live3)
        if lower < lastMotorLeft:
            setWheels(lower, lower)
        basic.pause(CONTROL_TICK_MS)
    setWheels(0, 0)
    if not running or not bypassActive:
        return
    bypassSteps += 1
    dockMode = 4
    stopReason = "BYPASS_CHECK"
    rememberScan([currentDistance(), 0, 0, 0])
def clearAdaptiveEvidence():
    global adaptiveMovingMs, adaptiveSamples, adaptiveAnchorRange, adaptiveEvidenceSince, adaptiveLastTick, adaptiveLastDriveAt, adaptiveLastRange
    adaptiveMovingMs = 0
    adaptiveSamples = 0
    adaptiveAnchorRange = -1
    adaptiveEvidenceSince = -1
    adaptiveLastTick = -1
    adaptiveLastDriveAt = -1
    adaptiveLastRange = -1
def adaptivePowerCeiling(distance23: number):
    if userSpeedControl:
        return roamingApproachPower(distance23)
    cap2 = roamingApproachPower(distance23)
    if distance23 > ROAM_SLOW_CM and distance23 <= 120:
        cap2 = min(cap2, 50)
    elif distance23 > 120 and distance23 <= 160:
        cap2 = min(cap2, 70)
    if requiredExitClearance() > BYPASS_CLEAR_CM or input.running_time() < adaptiveFailureUntil or input.running_time() < adaptiveUncertainUntil:
        cap2 = min(cap2, 25)
    return max(0, min(driveSpeed, cap2))
def adaptiveRequestedPower(distance24: number):
    if userSpeedControl:
        return roamingApproachPower(distance24)
    return max(0,
        min(driveSpeed,
            min(adaptiveForwardPower, adaptivePowerCeiling(distance24))))
# Sampled by the shared sonar task, never by a second ping source. Motor
# commands are not wheel motion. Evidence merely permits a bounded ramp.
def observeAdaptivePower():
    global adaptiveForwardPower, followEnabled, adaptiveUncertainUntil, followModeSelected, hazards, recovering, startupWarning, startupPending, adaptiveLastTick, adaptiveEvidenceSince, adaptiveAnchorRange, adaptiveLastDriveAt, adaptiveLastRange, adaptiveMovingMs, adaptiveSamples, adaptiveLastIncreaseAt
    if userSpeedControl:
        adaptiveForwardPower = driveSpeed
        clearAdaptiveEvidence()
        return
    now19 = input.running_time()
    range8 = currentDistance()
    if range8 <= 0:
        if running and not followEnabled and lastMotorLeft > 0 and lastMotorLeft == lastMotorRight:
            adaptiveForwardPower = min(adaptiveForwardPower, 20)
            adaptiveUncertainUntil = now19 + 1000
        clearAdaptiveEvidence()
        return
    moving = running and not followEnabled and not followModeSelected and not hazards and not recovering and not startupWarning and not startupPending and dockMode != 4 and lastMotorLeft > 0 and lastMotorLeft == lastMotorRight
    if not moving:
        # Brief bypass check pauses may retain evidence, but never add time.
        if lastMotorLeft != lastMotorRight or (adaptiveLastDriveAt >= 0 and now19 - adaptiveLastDriveAt > 1200):
            clearAdaptiveEvidence()
        adaptiveLastTick = -1
        return
    delta6 = now19 - adaptiveLastTick if adaptiveLastTick >= 0 else 0
    if (delta6 > 200) or (adaptiveEvidenceSince >= 0 and now19 - adaptiveEvidenceSince > 2500):
        clearAdaptiveEvidence()
        delta6 = 0
    if adaptiveLastRange > 0 and abs(range8 - adaptiveLastRange) > 25:
        adaptiveForwardPower = max(20, adaptiveForwardPower - 10)
        adaptiveUncertainUntil = now19 + 1000
        clearAdaptiveEvidence()
        delta6 = 0
    cap3 = adaptivePowerCeiling(range8)
    if adaptiveForwardPower > cap3:
        adaptiveForwardPower = cap3
        clearAdaptiveEvidence()
        delta6 = 0
    if adaptiveEvidenceSince < 0:
        adaptiveEvidenceSince = now19
        adaptiveAnchorRange = range8
    adaptiveLastTick = now19
    adaptiveLastDriveAt = now19
    adaptiveLastRange = range8
    adaptiveMovingMs = min(2000, adaptiveMovingMs + delta6)
    adaptiveSamples = min(40, adaptiveSamples + 1)
    risk = neuralStuckConfirmed() or earlyRiskConfirmed() or collisionRiskConfirmed() or requiredExitClearance() > BYPASS_CLEAR_CM
    permit = range8 > ADAPTIVE_BOOST_MIN_CM and not risk and now19 >= adaptiveFailureUntil and now19 >= adaptiveUncertainUntil and adaptiveMovingMs >= 600 and adaptiveSamples >= 5 and now19 - adaptiveLastIncreaseAt >= 800 and abs(range8 - adaptiveAnchorRange) >= 3
    if permit and adaptiveForwardPower < cap3:
        adaptiveForwardPower = min(cap3, adaptiveForwardPower + 5)
        adaptiveLastIncreaseAt = now19
        serial.write_line("POWER,AUTO," + str(adaptiveForwardPower) + ",MAX," + str(driveSpeed))
        clearAdaptiveEvidence()
# Preferences survive normal power cycles via one new row type in the existing
# log. No per-tick writes, no auto erase; full/incompatible flash cannot save.
def markSettingsChanged():
    global settingsDirty, settingsChangedAt
    settingsDirty = speedLevel != savedSpeedLevel
    settingsChangedAt = input.running_time()
def restorePreferenceRow(row4: str):
    global speedLevel, driveSpeed, adaptiveForwardPower, savedSpeedLevel, settingsRestored, settingsDirty
    v = row4.split(":")
    if len(v) != 2 or v[0] != "2":
        return
    level3 = parse_float(v[1])
    if not (level3 >= 1 and level3 <= 5 and level3 == Math.round(level3) and v[1] == "" + str(level3)):
        return
    speedLevel = level3
    driveSpeed = speedPowers[level3 - 1]
    adaptiveForwardPower = min(adaptiveForwardPower, driveSpeed)
    savedSpeedLevel = level3
    settingsRestored = True
    settingsDirty = False
def flushPreferences():
    global settingsDirty, flashReady, flashBusy, flashFull, savedSpeedLevel
    if not settingsDirty or input.running_time() - settingsChangedAt < 2000 or not eventFlashAllowed() or aiParking or remoteDirection != "" or remoteBrakeUntil >= 0:
        return
    level4 = speedLevel
    flashBusy = True
    logInternalEvent("PIPCFG1", 0, input.running_time(), 0, "2:" + str(level4), "")
    flashBusy = False
    if not flashFull:
        savedSpeedLevel = level4
        settingsDirty = speedLevel != savedSpeedLevel
        queueBLE("PREF," + str(activeSpeedLevel()) + ",SAVE," + preferenceSaveStatus())
def routeDirectionCooling(range9: number, left15: bool):
    if not (range9 > PIVOT_STOP_CM and range9 <= 180):
        return False
    newestFailure = -1
    lastOutcomeAt = -1
    lastOutcome = -1
    failures = 0
    now20 = input.running_time()
    queryHeading3 = compassStartHeading if compassTurnBusy else scanContextHeading
    u = 0
    for u in range(0, len(exitChoiceMemory), 5):
        if (exitChoiceMemory[u + 1] == 1) != left15 or abs(exitChoiceMemory[u] - range9) > 10:
            continue
        storedHeading3 = exitChoiceMemory[u + 4]
        if queryHeading3 >= 0 and storedHeading3 >= 0 and abs(compassDelta(storedHeading3, queryHeading3)) > 35:
            continue
        at2 = exitChoiceMemory[u + 3]
        age3 = now20 - at2
        if age3 < 0 or age3 > 90000:
            continue
        if exitChoiceMemory[u + 2] == 0:
            newestFailure = max(newestFailure, at2)
            failures += 1
        outcome3 = exitChoiceMemory[u + 2]
        if (outcome3 == 0 or outcome3 == 1) and at2 >= lastOutcomeAt:
            lastOutcomeAt = at2
            lastOutcome = outcome3
            if outcome3 == 1:
                failures = 0
    if newestFailure < 0 or lastOutcome != 0:
        return False
    return now20 - newestFailure <= (90000 if failures >= 2 else 45000)
def preferenceSaveStatus():
    global settingsDirty, flashReady
    if not settingsDirty:
        return "SAVED"
    if not flashReady:
        return "UNAVAILABLE"
    if flashFull:
        return "FLASH_FULL"
    return "PENDING"
def primeSadCruisePower():
    global sadCruisePrime, running, autonomousEnabled, sadContinuous, adaptiveForwardPower
    sadCruisePrime = False
    live4 = currentDistance()
    if userSpeedControl:
        # Preserve the fresh stopped launch check, but never choose speed from AI.
        if not running or not autonomousEnabled or not sadContinuous or followEnabled or bypassActive or recovering or hazards or obstacleRecoveryRequested or live4 <= 160 or lastMotorLeft > 0 or lastMotorRight > 0:
            return live4
        checked3 = stopAndCheck()
        adaptiveForwardPower = driveSpeed
        clearAdaptiveEvidence()
        return checked3
    if not running or not autonomousEnabled or not sadContinuous or followEnabled or bypassActive or recovering or hazards or obstacleRecoveryRequested or live4 <= 160 or lastMotorLeft > 0 or lastMotorRight > 0 or input.running_time() < adaptiveFailureUntil or input.running_time() < adaptiveUncertainUntil or requiredExitClearance() > BYPASS_CLEAR_CM or neuralStuckConfirmed() or earlyRiskConfirmed() or collisionRiskConfirmed():
        return live4
    # A small one-time starting-power allowance requires two NEW stopped
    # echoes in open space; elapsed time or flat moving sonar is not a boost.
    checked4 = stopAndCheck()
    if not running:
        return checked4
    if checked4 > 160:
        startPower = min(driveSpeed, 20 + speedLevel * 5)
        adaptiveForwardPower = min(adaptivePowerCeiling(checked4),
            max(adaptiveForwardPower, startPower))
        clearAdaptiveEvidence()
    return checked4
# Fixed, time-only normal acceleration. Never requires inferred movement,
# a neural score, changing sonar, or a route-outcome confidence value.
def userCruiseRamp(target: number):
    global userSpeedControl, nextUserCruiseIncreaseAt
    # Target is already safety/manoeuvre limited. Immediate normal AUTO
    # output is requested, not a launch boost followed by a low-power phase.
    if fixedAutoForward():
        return target
    if not userSpeedControl:
        return target
    previous4 = lastMotorLeft if lastMotorLeft > 0 and lastMotorLeft == lastMotorRight else 0
    if target <= previous4:
        return target
    now21 = input.running_time()
    if smoothAutonomousDrive():
        # One shared normal-cruise writer. At the usual 30ms navigation tick,
        # use 1–2 points instead of v2.11's discrete +5-point / 60ms steps.
        # Purely time-based; no AI score or inferred wheel movement required.
        # Fixed launch request to reduce time below a possible motor/floor
        # breakaway threshold. Not a measured threshold or a timed boost.
        # Never exceed the selected level or an active manoeuvre limit, and
        # do not drop back to a lower cruise request after starting.
        if previous4 <= 0:
            nextUserCruiseIncreaseAt = now21 + 15
            return min(target, 30)
        if now21 < nextUserCruiseIncreaseAt:
            return previous4
        # A delayed fiber may advance only two points, never catch up in a
        # large jump or run a loop of queued motor commands.
        increase = min(2, 1 + Math.idiv(now21 - nextUserCruiseIncreaseAt, 15))
        nextUserCruiseIncreaseAt = now21 + 15
        return min(target, previous4 + increase)
    # Historical ordinary-roam path only. Explicit Follow and BLE manual
    # driving retain their own separate acceleration/braking controllers.
    if previous4 > 0 and now21 < nextUserCruiseIncreaseAt:
        return previous4
    nextUserCruiseIncreaseAt = now21 + 60
    return min(target, previous4 + 10)
def sadRecheckPolicyActive():
    global followEnabled, followModeSelected, remoteManual
    return boundedSadRechecks and sadContinuous and autonomousEnabled and not followEnabled and not followModeSelected and not remoteManual
def resetSadRecheckState():
    global sadRecheckEpisodes, sadStuckCooldownUntil, sadCruiseEvidenceSince, sadCruiseEvidenceRange, sadCruiseEvidenceSequence
    sadRecheckEpisodes = 0
    sadStuckCooldownUntil = 0
    sadCruiseEvidenceSince = -1
    sadCruiseEvidenceRange = 0
    sadCruiseEvidenceSequence = -1
def observeSadCruiseEvidence():
    global recovering, hazards, obstacleRecoveryRequested, startupPending, startupWarning, sadCruiseEvidenceSince, sadCruiseEvidenceSequence, sadCruiseEvidenceRange, sadRecheckEpisodes
    if not sadRecheckPolicyActive():
        return
    range10 = currentDistance()
    eligible = running and not recovering and not hazards and not obstacleRecoveryRequested and not startupPending and not startupWarning and dockMode != 4 and stopReason == "FORWARD_REQUESTED_UNVERIFIED" and lastMotorLeft > 0 and lastMotorLeft == lastMotorRight and range10 > STOP_CM
    if not eligible:
        sadCruiseEvidenceSince = -1
        sadCruiseEvidenceSequence = -1
        return
    if sadCruiseEvidenceSequence == sonarSequence:
        return
    now22 = input.running_time()
    sadCruiseEvidenceSequence = sonarSequence
    if sadCruiseEvidenceSince < 0:
        sadCruiseEvidenceSince = now22
        sadCruiseEvidenceRange = range10
        return
    # Only reset the repeated-search budget after sustained forward requests
    # AND changed fresh sonar, not a timer alone or a clear stationary echo.
    # This is still weak sensor-context evidence, NOT measured wheel travel.
    if now22 - sadCruiseEvidenceSince >= 4000 and abs(range10 - sadCruiseEvidenceRange) >= 8:
        sadRecheckEpisodes = 0
        sadCruiseEvidenceSince = now22
        sadCruiseEvidenceRange = range10
def fixedAutoForward():
    global followEnabled, followModeSelected, remoteManual
    return fullPowerAutoForward and autonomousEnabled and not followEnabled and not followModeSelected and not remoteManual
def normalForwardCeiling():
    return 100 if fixedAutoForward() else driveSpeed
def activeSpeedLevel():
    return 5 if fixedAutoForward() else speedLevel
def smoothAutonomousDrive():
    global followEnabled, followModeSelected, remoteManual
    return autonomousDriveSmoothing and autonomousEnabled and not followEnabled and not followModeSelected and not remoteManual
def checkedAutoTurnPower():
    return min(driveSpeed, 35) if smoothAutonomousDrive() else AVOID_TURN_SPEED
def wideExitCanCruise(ahead7: number):
    global hazards, recovering, aiParking, obstacleRecoveryRequested
    return smoothAutonomousDrive() and running and bypassActive and ahead7 > 160 and currentDistance() > 160 and abs(currentDistance() - ahead7) <= 12 and not hazards and not recovering and not aiParking and not obstacleRecoveryRequested and requiredExitClearance() == BYPASS_CLEAR_CM and recentExitFailures == 0 and input.running_time() >= adaptiveFailureUntil and input.running_time() >= adaptiveUncertainUntil and not neuralStuckConfirmed() and not earlyRiskConfirmed() and not collisionRiskConfirmed()
def continuousSadRouteActive():
    return continuousSadRoutes and sadContinuous and smoothAutonomousDrive() and bypassActive
# All entry callers have already stopped for directional checks and accepted
# requiredExitClearance(). Keep shared live sonar; no fresh stopped check per
# timer tick, and no drive/stop/drive distance or timed travel quota.
def runContinuousSadRoute():
    global running, bypassMoveIssued, dockMode, bypassActive, clearCruiseSince, sadCruisePrime, stopReason, bypassSteps, lastCruiseSavedAt
    if not continuousSadRouteActive() or not running:
        return
    if checkRememberedApproach():
        return
    ahead8 = currentDistance()
    if ahead8 <= 0:
        queueRoamingExitScan("NO_FORWARD_ECHO")
        return
    if ahead8 <= STOP_CM:
        reportStop("OBJECT_AHEAD")
        return
    # The separate near-route continuation guard is retained, not conflated
    # with the normal 10cm straight-forward emergency threshold.
    if ahead8 <= BYPASS_CONTINUE_CM or (not bypassMoveIssued and ahead8 <= requiredExitClearance()):
        queueRoamingExitScan("BYPASS_REBLOCKED")
        return
    dockMode = 0
    # Expire only route-monitoring context, NOT motor movement. Normal
    # cruising resumes in the same call without a zero command or new scan.
    if input.running_time() - bypassStartedAt >= 8000:
        bypassActive = False
        clearCruiseSince = -1
        sadCruisePrime = False
        roamCruiseStep()
        return
    power6 = userCruiseRamp(adaptiveRequestedPower(ahead8))
    if not running or not continuousSadRouteActive():
        return
    if power6 <= 0:
        reportStop("OBJECT_AHEAD")
        return
    stopReason = "FORWARD_REQUESTED_UNVERIFIED"
    bypassMoveIssued = True
    bypassSteps = 1
    setWheels(power6, power6)
    # Save rough sonar without pausing the motors. Existing flash buffering
    # remains responsible for stopped-only persistence.
    if input.running_time() - lastCruiseSavedAt >= 2000:
        rememberScan([ahead8, 0, 0, 0])
        lastCruiseSavedAt = input.running_time()
# ---------- WATCH-ONLY EXPERIMENTAL DATA COLLECTION ----------
# Old WATCH model removed. Historical log rows remain readable/preserved.
# No WATCH data is read by any controller, speed, safety or mode function.
def watchParked():
    global running, remoteManual, closeSearchPending, closeSearchBusy, startRequested, obstacleRecoveryRequested, hazardEscapePending, startupPending, startupWarning
    return not running and not remoteManual and not closeSearchPending and not closeSearchBusy and not startRequested and not obstacleRecoveryRequested and not hazardEscapePending and not startupPending and not startupWarning and lastMotorLeft == 0 and lastMotorRight == 0

def on_forever12():
    # Former WATCH writer removed.
    basic.pause(200)
basic.forever(on_forever12)

# ---------- BOUNDED COMPASS-ASSISTED 180-DEGREE STUCK ESCAPE ----------
# Field/stability gates reject some interference, NOT all magnetic errors.
# No side/rear sensing: front clearance does not prove a safe swept area.
def compassDelta(from2: number, to: number):
    return (to - from2 + 540) % 360 - 180
def compassReadStopped():
    # Compass removed: no sensor access, calibration or heading authority.
    return -1
def compassReadSamples():
    # Compass removed: no sensor access, calibration or heading authority.
    return -1
def compassTurnContext():
    global followEnabled, followModeSelected, remoteManual, compassPreparing, hazards, aiParking
    return compassTurnBusy and running and autonomousEnabled and not followEnabled and not followModeSelected and not remoteManual and not compassPreparing and not hazards and not aiParking
def compassTurnStop(reason9: str):
    global indicatingLeft, indicatingRight, compassTurnBusy, running
    setWheels(0, 0)
    noteCompassDirectionFailure(reason9)
    indicatingLeft = False
    indicatingRight = False
    compassTurnBusy = False
    # A user/mode cancellation must retain its own state and reason.
    if not running:
        return
    serial.write_line("COMPASS,STOP," + reason9 + ",LAST," + str(compassLastHeading))
    reportStop(reason9)
def compassStuckHalfTurn():
    # Compass removed: no sensor access, calibration or heading authority.
    return
# ---------- SHORT-LIVED FAILED-CHOICE MEMORY ----------
# Similar range/heading is NOT object recognition or verified motor stall.
def failedContextMatches(range12: number, heading3: number, base9: number):
    if abs(failedDirections[base9] - range12) > 15:
        return False
    storedHeading4 = failedDirections[base9 + 2]
    return heading3 < 0 or storedHeading4 < 0 or abs(compassDelta(storedHeading4, heading3)) <= 35
def rememberFailedDirection(range13: number, left17: bool, heading4: number):
    global failedDirectionMemoryEnabled
    if not failedDirectionMemoryEnabled or not (range13 > PIVOT_STOP_CM and range13 <= 500):
        return
    now23 = input.running_time()
    c = 0
    while c < len(failedDirections):
        if (failedDirections[c + 1] == 1) == left17 and failedContextMatches(range13, heading4, c):
            failedDirections[c] = range13
            failedDirections[c + 2] = heading4
            failedDirections[c + 3] = now23
            return
        c += 4
    if len(failedDirections) >= 32:
        for g in range(4, len(failedDirections)):
            failedDirections[g - 4] = failedDirections[g]
        for h in range(4):
            failedDirections.pop()
    failedDirections.append(range13)
    failedDirections.append(1 if left17 else 0)
    failedDirections.append(heading4)
    failedDirections.append(now23)
def failedDirectionCooling(range14: number, left18: bool, heading5: number):
    global failedDirectionMemoryEnabled
    if not failedDirectionMemoryEnabled:
        return False
    now24 = input.running_time()
    i2 = 0
    while i2 < len(failedDirections):
        age4 = now24 - failedDirections[i2 + 3]
        if age4 >= 0 and age4 < FAILED_DIRECTION_TTL_MS and (failedDirections[i2 + 1] == 1) == left18 and failedContextMatches(range14, heading5, i2):
            return True
        i2 += 4
    return False
def bothFailedDirectionsCooling(range15: number, heading6: number):
    return failedDirectionCooling(range15, True, heading6) and failedDirectionCooling(range15, False, heading6)
def noteCompassDirectionFailure(reason10: str):
    global compassChoiceAttempted
    if not compassChoiceAttempted:
        return
    # Sensor faults or user/mode cancellation must NOT teach a bad route.
    if reason10 == "COMPASS_TURN_NO_PROGRESS" or reason10 == "COMPASS_TURN_BLOCKED" or reason10 == "OBJECT_AHEAD" or reason10 == "MORE_TURN_CLEARANCE_NEEDED" or reason10 == "COMPASS_TURN_NO_CLEARANCE":
        rememberFailedDirection(compassChoiceRange, compassChoiceLeft, compassStartHeading)
    compassChoiceAttempted = False
# ---------- EXPLAINABLE STOP AUDIT (NOT TRAINING LABELS) ----------
def stopCategory(reason11: str):
    if reason11 == "USER_STOP":
        return "USER_OR_MODE"
    if reason11.index_of("TIMEOUT") >= 0 and reason11.index_of("REMOTE") == 0:
        return "MANUAL_LINK"
    if reason11.index_of("LIMIT") >= 0 or reason11 == "ESCAPE_BOTH_DIRECTIONS_COOLING":
        return "RETRY_LIMIT"
    if reason11.index_of("COMPASS") == 0:
        return "COMPASS"
    if reason11.index_of("ECHO") >= 0:
        return "SONAR_MISSING"
    if reason11.index_of("OBJECT") >= 0 or reason11.index_of("CLEARANCE") >= 0 or reason11.index_of("TOO_CLOSE") >= 0 or reason11 == "AI_PARKED" or reason11.index_of("TURN_CLEAR") >= 0:
        return "OBJECT_OR_CLEARANCE"
    if reason11.index_of("REMOTE") == 0:
        return "MANUAL_CONTROL"
    if reason11.index_of("STUCK") >= 0 or reason11.index_of("EXIT") >= 0 or reason11.index_of("PATH") >= 0 or reason11.index_of("DETOUR") >= 0 or reason11.index_of("RISK") >= 0:
        return "ROUTE_CHECK"
    return "OTHER"
def stopExplanation(reason12: str):
    if reason12 == "SAD_RECHECK_LIMIT":
        return "Repeated route checks reached their limit"
    if reason12 == "RECOVERY_LIMIT":
        return "Reverse recovery attempts exhausted"
    if reason12 == "COMPASS_TURN_LIMIT":
        return "Compass pivot count exhausted"
    if reason12 == "COMPASS_TURN_TIMEOUT":
        return "Compass turn time budget exhausted"
    if reason12 == "COMPASS_TURN_OVERSHOOT":
        return "Estimated turn exceeded its allowed angle"
    if reason12 == "COMPASS_TURN_NO_CLEARANCE":
        return "Insufficient front clearance for compass turn"
    if reason12 == "COMPASS_UNRELIABLE" or reason12 == "COMPASS_TURN_INCONSISTENT":
        return "Heading readings unreliable or inconsistent"
    if reason12 == "COMPASS_NOT_READY":
        return "Compass not initialised"
    if reason12 == "COMPASS_TURN_NO_PROGRESS":
        return "Heading changed too little during turn requests"
    if reason12 == "COMPASS_TURN_BLOCKED":
        return "Opposite heading reached but route clearance insufficient"
    if reason12 == "ESCAPE_BOTH_DIRECTIONS_COOLING":
        return "Both directions recently failed in similar context"
    group = stopCategory(reason12)
    if group == "USER_OR_MODE":
        return "Stopped by control input or mode change"
    if group == "MANUAL_LINK":
        return "Manual command heartbeat expired"
    if group == "RETRY_LIMIT":
        return "Bounded retry or turn limit reached"
    if group == "SONAR_MISSING":
        return "Front echo missing or stale"
    if group == "OBJECT_OR_CLEARANCE":
        return "Object or insufficient clearance"
    if group == "COMPASS":
        return "Compass turn stopped by its safety checks"
    if group == "ROUTE_CHECK":
        return "Route check requested or route failed"
    if group == "MANUAL_CONTROL":
        return "Manual driving stopped"
    return "Controller stop; inspect exact reason code"
# Logged controller summaries, NOT literal thoughts or proof of physical motion.
# Keep existing CSV columns and PIPS2/PIP1/PIPD1 payloads unchanged.
def decisionSummaryText(reason: str):
    if reason == "BOOT":
        return "Firmware started - waiting for explicit physical start"
    if reason == "STARTUP_COUNTDOWN":
        return "Countdown active - motors remain gated before initial scan"
    if reason == "POSSIBLY_STUCK":
        return "Front readings changed little during forward commands - checking route - actual stall unconfirmed"
    if reason == "COMPASS_UNRELIABLE" or reason == "COMPASS_TURN_INCONSISTENT":
        return "Heading quality check failed - stopped - no blind compass turn"
    if reason == "NO_FORWARD_ECHO":
        return "Front echo missing or stale - movement stopped"
    if reason == "OBJECT_AHEAD":
        return "Front obstacle threshold reached - movement stopped before eligible bounded recovery"
    if reason == "USER_STOP":
        return "Physical or mode stop processed - movement commands cancelled"
    if reason == "FORWARD_REQUESTED_UNVERIFIED":
        return "Forward motor power requested - actual wheel motion unmeasured"
    if reason == "WAITING_TO_SCAN" or reason == "SCANNING_FOR_EXIT":
        return "Checking route choices with sonar - clearance not guaranteed"
    if reason == "TIMED_HAZARD_ESCAPE" or reason == "REVERSING_BRIEFLY":
        return "Bounded recovery reverse stage - rear clearance is not sensed"
    if reason == "RECOVERY_LIMIT":
        return "Recovery budget exhausted - stopped until explicit restart"
    if reason == "READY":
        return "Stopped and waiting for physical start"
    return "Controller state recorded - inspect exact PHASE code and requested powers"

def queueDecisionSummary(reason: str):
    global nextDecisionId, droppedDecisionRows
    # Bounded RAM only here. Never write flash from the moving/STOP path.
    if not flashReady or flashFull:
        return
    safeReason = reason.replace(",", ";").replace("\n", " ")
    summary = "PHASE=" + safeReason + "|DECISION=" + decisionSummaryText(reason)
    if len(pendingDecisionRows) >= 8:
        pendingDecisionRows.shift()
        droppedDecisionRows += 1
    metadata = "FW=" + AI_VERSION + "|KIND=CONTROLLER_SUMMARY|REQUEST_L=" + str(lastMotorLeft) + "|REQUEST_R=" + str(lastMotorRight) + "|RUN_FLAG=" + str(1 if running else 0) + "|RETRIES=" + str(escapeAttemptCount) + "|MOOD=" + personalityMode + "|LIGHT_FILTERED=" + str(ambientLightLevel) + "|LIGHT_SAMPLES=" + str(lightSampleCount) + "|AUTO_HEADLIGHT_REQUEST=" + str(1 if automaticHeadlightsOn else 0) + "|LAST_ACCEPTED_HEADING=" + str(compassLastHeading) + "|LAST_ACCEPTED_FIELD=" + str(compassLastField) + "|DROPPED_BEFORE=" + str(droppedDecisionRows)
    metadata += "|PROG=" + str(progressEvidenceCount) + "/" + str(progressEvidenceSpan) + "/" + str(progressEvidenceDelta10) + "/" + str(progressEvidenceRate10) + "/" + str(input.running_time() - progressEvidenceAt if progressEvidenceAt >= 0 else -1)
    metadata += "|MAG=DISABLED/0/-1/-1/-1"
    metadata += "|DRV=" + str(wheelDriverCalls) + "/" + str(wheelDriverLeft) + "/" + str(wheelDriverRight) + "/" + str(input.running_time() - wheelDriverAt if wheelDriverAt >= 0 else -1)
    metadata += "|ECHO=" + str(sonarDistance) + "/" + str(input.running_time() - sonarUpdatedAt)
    metadata += "|MOTOR=" + motorState + "/" + str(motorRequestSequence) + "/" + str(motorSentEpoch) + "/" + str(motorHandoverCount)
    row = str(nextDecisionId) + "," + str(input.running_time()) + "," + str(currentDistance()) + "," + summary + "," + metadata
    nextDecisionId += 1
    pendingDecisionRows.append(row)

def observeDecisionSummary():
    global lastDecisionPollAt, lastDecisionKey, decisionBootQueued
    if not flashReady or flashFull:
        return
    if not decisionBootQueued:
        queueDecisionSummary("BOOT")
        decisionBootQueued = True
    now = input.running_time()
    if now - lastDecisionPollAt < 1000:
        return
    lastDecisionPollAt = now
    key = stopReason + ":" + str(1 if running else 0) + ":" + personalityMode + ":" + str(1 if automaticHeadlightsOn else 0)
    if key != lastDecisionKey:
        lastDecisionKey = key
        queueDecisionSummary(stopReason)

def flushOneParkedDecision():
    global flashBusy
    # Existing local parked interlock plus zero-priority background logging.
    if not watchParked() or flashBusy or not flashReady or flashFull or len(pendingDecisionRows) == 0 or len(pendingFlashRows) > 0 or len(pendingSensorRows) > 0 or len(pendingEscapeRows) > 0 or len(pendingStopRows) > 0:
        return
    fields = pendingDecisionRows[0].split(",")
    if len(fields) != 5:
        pendingDecisionRows.shift()
        return
    flashBusy = True
    logInternalEvent("PIPT1", parse_float(fields[0]), parse_float(fields[1]), parse_float(fields[2]), fields[3], fields[4])
    flashBusy = False
    if not flashFull:
        pendingDecisionRows.shift()

def recordStopDiagnostic(reason13: str, front: number, beforeLeft: number, beforeRight: number):
    global nextStopId, droppedStopRows
    # Motor-off action occurs before audit creation/transmission/storage.
    payload = reason13 + ":" + stopCategory(reason13) + ":" + str(beforeLeft) + ":" + str(beforeRight) + ":" + str(lastMotorLeft) + ":" + str(lastMotorRight) + ":" + str(escapeAttemptCount) + ":" + str(compassLastHeading)
    row5 = "" + str(nextStopId) + "," + str(input.running_time()) + "," + str(front) + "," + payload
    nextStopId += 1
    if len(recentStopRows) >= 24:
        recentStopRows.shift()
    recentStopRows.append(row5)
    if len(pendingStopRows) >= 24:
        pendingStopRows.shift()
        droppedStopRows += 1
    pendingStopRows.append(row5)
    queueDecisionSummary(reason13)
    serial.write_line("STOPDIAG," + row5 + ",TEXT," + stopExplanation(reason13))
def flushOneParkedStopDiagnostic():
    global flashReady, flashBusy, flashFull
    if not watchParked() or flashBusy or not flashReady or flashFull or len(pendingStopRows) == 0 or len(pendingFlashRows) > 0 or len(pendingSensorRows) > 0 or len(pendingEscapeRows) > 0:
        return
    fields7 = pendingStopRows[0].split(",")
    if len(fields7) != 4:
        pendingStopRows.shift()
        return
    flashBusy = True
    logInternalEvent("PIPD1", parse_float(fields7[0]), parse_float(fields7[1]), parse_float(fields7[2]), fields7[3], AI_VERSION + ":" + str(droppedStopRows))
    flashBusy = False
    if not flashFull:
        pendingStopRows.shift()

def on_forever13():
    observeDecisionSummary()
    flushOneParkedStopDiagnostic()
    flushOneParkedDecision()
    basic.pause(200)
basic.forever(on_forever13)

# ---------- MICROSOFT-STYLE TURN-RATIO STEERING ADAPTER ----------
# Adapted from microsoft/microbit-robot RobotDriver.updateSpeed wheel mixing.
# Pinned commit: 8920ff46ad4f853fe8d513330559237b7f57885f.
# Original: https://github.com/microsoft/microbit-robot/blob/8920ff46ad4f853fe8d513330559237b7f57885f/robotdriver.ts
# This is NOT the complete upstream driver. No upstream background workers,
# radio/line assists, drift, speed/turn smoothing or duration waiting copied.
# Pip retains its explicit stop, driver, interlocks, timing and compass policy.
# Use explicit value/magnitude argument order on BOTH channel clamps here,
# preserving negative wheel signs with ordinary signed bounds.
"""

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

"""
def microsoftSteeringClamp(value4: number, magnitude: number):
    return max(-magnitude, min(magnitude, Math.round(value4)))
def microsoftSteeringPair(turnRatio: number, speed2: number):
    # Fail closed for NaN/infinity/absurd inputs; no incoming BLE STEER command
    # is introduced. These inputs are internal bounded navigation requests.
    if not (turnRatio >= -1000000 and turnRatio <= 1000000 and speed2 >= -1000000 and speed2 <= 1000000):
        return [0, 0]
    turnRatio = microsoftSteeringClamp(turnRatio, 200)
    speed2 = microsoftSteeringClamp(speed2, 100)
    left19 = 0
    right6 = 0
    if turnRatio < 0:
        right6 = speed2
        left19 = speed2 * (1 + turnRatio / 100)
    else:
        left19 = speed2
        right6 = speed2 * (1 - turnRatio / 100)
    magnitude2 = abs(speed2)
    return [microsoftSteeringClamp(left19, magnitude2),
        microsoftSteeringClamp(right6, magnitude2)]
def microsoftSteerWheels(turnRatio2: number, speed3: number):
    global running
    if not running:
        setWheels(0, 0)
        return
    pair3 = microsoftSteeringPair(turnRatio2, speed3)
    # All real motor requests continue through Pip's central safety interlock.
    setWheels(pair3[0], pair3[1])
# v2.27: WATCH-ONLY impact candidate detector, 20ms requested cadence.
# Thresholds are uncalibrated hypotheses. A bump may trigger; a slow push may not.
# No inference that movement occurred, no motor/recovery requests.
def observeImpactCandidate():
    global remoteManual, recovering, startupWarning, hazards, aiParking, compassTurnBusy, impactEligibleSince, impactPrevValid, impactLastAt, impactWhiteUntil, impactBeepPending, impactPrevX, impactPrevY, impactPrevZ, impactPreviousSampleAt
    now25 = input.running_time()
    eligible2 = running and not remoteManual and not recovering and not startupWarning and not hazards and not aiParking and dockMode != 4 and not compassTurnBusy and lastMotorLeft >= 20 and lastMotorLeft == lastMotorRight
    x4 = input.acceleration(Dimension.X)
    y4 = input.acceleration(Dimension.Y)
    z3 = input.acceleration(Dimension.Z)
    if not eligible2:
        impactEligibleSince = -1
        impactPrevValid = False
        return
    if impactEligibleSince < 0:
        impactEligibleSince = now25
    span = now25 - impactPreviousSampleAt
    fresh = impactPrevValid and span >= 10 and span <= 80
    change = abs(x4 - impactPrevX) + abs(y4 - impactPrevY) + abs(z3 - impactPrevZ)
    magnitudeSquared = x4 * x4 + y4 * y4 + z3 * z3
    if fresh and now25 - impactEligibleSince >= 500 and now25 - impactLastAt >= 3000 and change >= 900 and magnitudeSquared >= 1600 * 1600:
        impactLastAt = now25
        impactWhiteUntil = now25 + 650
        impactBeepPending = True
        serial.write_line("IMPACT_CANDIDATE," + str(now25) + ",WATCH_ONLY,NO_REVERSE,JOLT_MG," + str(change) + ",FRONT_CM," + str(currentDistance()))
        queueBLE("IMPACT_CANDIDATE,WATCH_ONLY,NO_REVERSE")
    impactPrevX = x4
    impactPrevY = y4
    impactPrevZ = z3
    impactPrevValid = True
    impactPreviousSampleAt = now25

def on_forever14():
    observeImpactCandidate()
    basic.pause(20)
basic.forever(on_forever14)

def on_forever15():
    global impactBeepPending
    # Suppress a pending indicator after a stop/cancel; never sample mic.
    # v2.29: sound reserved exclusively for commanded reverse.
    if impactBeepPending:
        impactBeepPending = False
    basic.pause(20)
basic.forever(on_forever15)

# A command-state indicator, NOT measured wheel motion.
def reverseCommanded():
    return (running or remoteManual) and lastMotorLeft < 0 and lastMotorRight < 0 and lastMotorLeft >= -100 and lastMotorRight >= -100
# Command-state helper retained for lights; speaker sounds disabled.
def indicatedTurnCommanded():
    global hazards, hazardEscapePending
    return (running or remoteManual) and not hazards and not hazardEscapePending and not reverseCommanded() and (indicatingLeft or indicatingRight) and lastMotorLeft != lastMotorRight and lastMotorLeft >= -100 and lastMotorRight >= -100
# Silent compatibility helper retained so unrelated motor callers are unchanged.
def setDrivingTone(frequency: number):
    global drivingToneHz
    # All speaker sounds removed at user request; never dispatch a tone.
    drivingToneHz = 0
def updateDrivingSound():
    global indicatorClickWasLit, indicatorClickUntil, drivingToneHz
    indicatorClickWasLit = False
    indicatorClickUntil = 0
    drivingToneHz = 0

def on_forever16():
    global logoDownAt
    if not logoControlsAllowed():
        logoDownAt = -1
    updateDrivingSound()
    basic.pause(10)
basic.forever(on_forever16)

# Stop reverse early after three NEW fresh echoes >=30cm with stability gates. Always recheck while
# stopped afterwards. This is a front reading, NOT rear clearance or distance travelled.
def waitForReverseClearance(milliseconds3: number):
    # Refresh only the reverse already authorised by the caller. Never arm a
    # reverse from this wait helper, extend its deadline, or adopt a newer run.
    reverseEpoch = controlEpoch
    reverseLeft = lastMotorLeft
    reverseRight = lastMotorRight
    if not running or reverseLeft >= 0 or reverseRight >= 0:
        return False
    started = input.running_time()
    deadline8 = started + milliseconds3
    lastSequence = sonarSequence
    clearSamples = 0
    clearSince = -1
    while running and reverseEpoch == controlEpoch and input.running_time() < deadline8:
        if lastMotorLeft != reverseLeft or lastMotorRight != reverseRight:
            return False
        cm2 = currentDistance()
        if cm2 <= 0:
            reportStop("NO_FORWARD_ECHO")
            return False
        if sonarSequence != lastSequence:
            lastSequence = sonarSequence
            if cm2 >= REVERSE_CLEAR_CM:
                if clearSince < 0:
                    clearSince = input.running_time()
                clearSamples += 1
            else:
                clearSamples = 0
                clearSince = -1
            # v2.42: isolated high echoes cannot end the burst immediately.
            # Still bounded by the caller's original deadline; no rear sensing.
            if clearSamples >= 3 and clearSince >= 0 and input.running_time() - clearSince >= 150 and input.running_time() - started >= 250:
                setWheels(0, 0)
                serial.write_line("RECOVERY,REVERSE_TARGET_ECHO,CM," + str(cm2) + ",STABLE_MS," + str((input.running_time() - clearSince)))
                return running and reverseEpoch == controlEpoch
        # setWheels retains permission/sonar checks and the existing 150 ms
        # reverse resend cache. No power boost or extra reverse time is added.
        setWheels(reverseLeft, reverseRight)
        if not running or reverseEpoch != controlEpoch or lastMotorLeft != reverseLeft or lastMotorRight != reverseRight:
            return False
        if not waitWhileRunning(10):
            return False
    return running and reverseEpoch == controlEpoch
def rememberApproachContext(closeCm: number):
    # Compass removed: no sensor access, calibration or heading authority.
    return
def checkRememberedApproach():
    # Compass removed: no sensor access, calibration or heading authority.
    return False
# Boxer-inspired steering style, not Boxer firmware or sensor capability.
# Optional arc in roomy EXIT SEARCHES only. It does not replace the controller,
# cardinal startup scan, tight pivots or manual driving. Compass arcs disabled.
# Return >=60: accepted front range; 0: skipped; -2: attempted, fallback; -1: stopped.
def tryAutonomousExitArc(left20: bool):
    # Compass removed: no sensor access, calibration or heading authority.
    return 0
# v2.41: simulation-trained reward tree; OBSERVATION ONLY, no motor authority.
# Experimental, unreliable and not calibrated to real Pip. Values are reward
# estimates, NOT confidence or proof of safe actions. Model is sklearn-trained;
# exact learned tree ported to TypeScript, NOT an emlearn C runtime integration.
watchTreeLeft: List[number] = [1,
    2,
    3,
    4,
    5,
    6,
    7,
    -1,
    -1,
    -1,
    11,
    12,
    -1,
    -1,
    15,
    -1,
    -1,
    18,
    19,
    20,
    -1,
    -1,
    -1,
    -1,
    25,
    26,
    27,
    -1,
    -1,
    30,
    31,
    -1,
    -1,
    34,
    -1,
    -1,
    -1,
    38,
    39,
    40,
    41,
    42,
    -1,
    -1,
    45,
    -1,
    -1,
    48,
    49,
    -1,
    -1,
    52,
    -1,
    -1,
    55,
    56,
    57,
    -1,
    -1,
    60,
    -1,
    -1,
    63,
    -1,
    65,
    -1,
    -1,
    68,
    69,
    70,
    -1,
    -1,
    73,
    74,
    -1,
    -1,
    77,
    -1,
    -1,
    -1,
    81,
    82,
    83,
    84,
    85,
    86,
    -1,
    -1,
    -1,
    90,
    91,
    -1,
    -1,
    94,
    -1,
    -1,
    97,
    98,
    99,
    -1,
    -1,
    102,
    -1,
    -1,
    105,
    106,
    -1,
    -1,
    109,
    -1,
    -1,
    112,
    113,
    -1,
    -1,
    116,
    117,
    118,
    -1,
    -1,
    121,
    -1,
    -1,
    124,
    -1,
    126,
    -1,
    -1,
    129,
    130,
    -1,
    132,
    133,
    134,
    -1,
    -1,
    137,
    -1,
    -1,
    140,
    141,
    -1,
    -1,
    144,
    -1,
    -1,
    147,
    148,
    149,
    150,
    -1,
    -1,
    153,
    -1,
    -1,
    156,
    157,
    -1,
    -1,
    160,
    -1,
    -1,
    163,
    164,
    165,
    -1,
    -1,
    168,
    -1,
    -1,
    -1]
watchTreeRight: List[number] = [80,
    37,
    24,
    17,
    10,
    9,
    8,
    -1,
    -1,
    -1,
    14,
    13,
    -1,
    -1,
    16,
    -1,
    -1,
    23,
    22,
    21,
    -1,
    -1,
    -1,
    -1,
    36,
    29,
    28,
    -1,
    -1,
    33,
    32,
    -1,
    -1,
    35,
    -1,
    -1,
    -1,
    67,
    54,
    47,
    44,
    43,
    -1,
    -1,
    46,
    -1,
    -1,
    51,
    50,
    -1,
    -1,
    53,
    -1,
    -1,
    62,
    59,
    58,
    -1,
    -1,
    61,
    -1,
    -1,
    64,
    -1,
    66,
    -1,
    -1,
    79,
    72,
    71,
    -1,
    -1,
    76,
    75,
    -1,
    -1,
    78,
    -1,
    -1,
    -1,
    128,
    111,
    96,
    89,
    88,
    87,
    -1,
    -1,
    -1,
    93,
    92,
    -1,
    -1,
    95,
    -1,
    -1,
    104,
    101,
    100,
    -1,
    -1,
    103,
    -1,
    -1,
    108,
    107,
    -1,
    -1,
    110,
    -1,
    -1,
    115,
    114,
    -1,
    -1,
    123,
    120,
    119,
    -1,
    -1,
    122,
    -1,
    -1,
    125,
    -1,
    127,
    -1,
    -1,
    146,
    131,
    -1,
    139,
    136,
    135,
    -1,
    -1,
    138,
    -1,
    -1,
    143,
    142,
    -1,
    -1,
    145,
    -1,
    -1,
    162,
    155,
    152,
    151,
    -1,
    -1,
    154,
    -1,
    -1,
    159,
    158,
    -1,
    -1,
    161,
    -1,
    -1,
    170,
    167,
    166,
    -1,
    -1,
    169,
    -1,
    -1,
    -1]
watchTreeFeature: List[number] = [0,
    5,
    0,
    3,
    2,
    2,
    2,
    -2,
    -2,
    -2,
    0,
    2,
    -2,
    -2,
    2,
    -2,
    -2,
    0,
    2,
    4,
    -2,
    -2,
    -2,
    -2,
    0,
    3,
    2,
    -2,
    -2,
    0,
    0,
    -2,
    -2,
    2,
    -2,
    -2,
    -2,
    0,
    5,
    2,
    5,
    0,
    -2,
    -2,
    0,
    -2,
    -2,
    4,
    0,
    -2,
    -2,
    2,
    -2,
    -2,
    2,
    5,
    2,
    -2,
    -2,
    4,
    -2,
    -2,
    3,
    -2,
    2,
    -2,
    -2,
    0,
    2,
    0,
    -2,
    -2,
    5,
    2,
    -2,
    -2,
    4,
    -2,
    -2,
    -2,
    0,
    2,
    2,
    5,
    0,
    0,
    -2,
    -2,
    -2,
    0,
    2,
    -2,
    -2,
    0,
    -2,
    -2,
    2,
    0,
    5,
    -2,
    -2,
    5,
    -2,
    -2,
    5,
    3,
    -2,
    -2,
    4,
    -2,
    -2,
    0,
    5,
    -2,
    -2,
    2,
    5,
    0,
    -2,
    -2,
    2,
    -2,
    -2,
    0,
    -2,
    2,
    -2,
    -2,
    3,
    2,
    -2,
    4,
    0,
    2,
    -2,
    -2,
    2,
    -2,
    -2,
    2,
    2,
    -2,
    -2,
    2,
    -2,
    -2,
    0,
    0,
    3,
    2,
    -2,
    -2,
    5,
    -2,
    -2,
    2,
    2,
    -2,
    -2,
    0,
    -2,
    -2,
    0,
    0,
    5,
    -2,
    -2,
    0,
    -2,
    -2,
    -2]
watchTreeThreshold: List[number] = [20.873796463012695,
    2.5,
    7.876463890075684,
    0.29999999701976776,
    1.97637540102005,
    1.607883632183075,
    1.1392905712127686,
    -2.0,
    -2.0,
    -2.0,
    5.21336030960083,
    86.5296516418457,
    -2.0,
    -2.0,
    6.104736089706421,
    -2.0,
    -2.0,
    1.5664698481559753,
    90.51393127441406,
    -0.04999999701976776,
    -2.0,
    -2.0,
    -2.0,
    -2.0,
    20.68691062927246,
    -0.3999999910593033,
    9.834368228912354,
    -2.0,
    -2.0,
    19.992701530456543,
    19.25938892364502,
    -2.0,
    -2.0,
    21.461628913879395,
    -2.0,
    -2.0,
    -2.0,
    6.92890191078186,
    4.5,
    2.0787644386291504,
    3.5,
    1.2384530305862427,
    -2.0,
    -2.0,
    1.2384530305862427,
    -2.0,
    -2.0,
    -0.17499999701976776,
    2.836655378341675,
    -2.0,
    -2.0,
    90.51393127441406,
    -2.0,
    -2.0,
    83.12623596191406,
    5.5,
    38.60445213317871,
    -2.0,
    -2.0,
    0.125,
    -2.0,
    -2.0,
    -0.17499999701976776,
    -2.0,
    106.89033126831055,
    -2.0,
    -2.0,
    20.70781707763672,
    7.2481725215911865,
    8.843778610229492,
    -2.0,
    -2.0,
    5.5,
    60.59404754638672,
    -2.0,
    -2.0,
    0.125,
    -2.0,
    -2.0,
    -2.0,
    71.39035034179688,
    62.40646743774414,
    24.66987705230713,
    2.5,
    54.60985565185547,
    42.12352180480957,
    -2.0,
    -2.0,
    -2.0,
    30.757802963256836,
    24.51716136932373,
    -2.0,
    -2.0,
    53.63407325744629,
    -2.0,
    -2.0,
    31.07211208343506,
    25.01966094970703,
    2.5,
    -2.0,
    -2.0,
    2.5,
    -2.0,
    -2.0,
    3.5,
    -0.17499999701976776,
    -2.0,
    -2.0,
    0.45000000298023224,
    -2.0,
    -2.0,
    25.513586044311523,
    2.5,
    -2.0,
    -2.0,
    126.40444564819336,
    2.5,
    49.96952247619629,
    -2.0,
    -2.0,
    99.67280578613281,
    -2.0,
    -2.0,
    53.44699287414551,
    -2.0,
    139.5394287109375,
    -2.0,
    -2.0,
    -0.17499999701976776,
    8.156513452529907,
    -2.0,
    -0.04999999701976776,
    111.5471076965332,
    83.23772811889648,
    -2.0,
    -2.0,
    118.62454223632812,
    -2.0,
    -2.0,
    83.2769660949707,
    22.021109580993652,
    -2.0,
    -2.0,
    83.55466842651367,
    -2.0,
    -2.0,
    86.27898788452148,
    82.1796875,
    0.125,
    72.50877334594727,
    -2.0,
    -2.0,
    3.5,
    -2.0,
    -2.0,
    85.88149642944336,
    81.8701057434082,
    -2.0,
    -2.0,
    85.32677459716797,
    -2.0,
    -2.0,
    182.85733795166016,
    131.10716247558594,
    3.5,
    -2.0,
    -2.0,
    155.4608917236328,
    -2.0,
    -2.0,
    -2.0]
watchTreeValue: List[number] = [-4.9471578909782,
    -11.280267959542147,
    -22.937457736723694,
    -25.45386330785378,
    -24.419516843840366,
    -28.3305351156094,
    -25.938746555537957,
    -27.124326808635907,
    -23.144164530378504,
    -36.977770678944744,
    -23.38119340885741,
    -22.663494170995364,
    -22.16723156362707,
    -25.450199581601858,
    -25.66719838871443,
    -32.14129700632419,
    -22.152694710583375,
    -28.27122605745206,
    -26.268092500443725,
    -23.297384616329868,
    -29.954551796456837,
    -21.53888762535295,
    -35.31524832933599,
    -39.413656468310826,
    -20.204361685857624,
    -19.692845789504567,
    -24.672113025907205,
    -27.203473407076498,
    -22.773592740030214,
    -19.257159906319398,
    -19.64851220090069,
    -19.21080446821515,
    -25.38248349908148,
    -16.352913930742343,
    -15.551160551836661,
    -17.34331516350819,
    -35.03832268009466,
    -2.537375626655959,
    -5.226995469245416,
    -7.784797019093054,
    -15.873235752375509,
    -20.31194856024443,
    -16.65626175931096,
    -23.6790285084726,
    -11.434522944506583,
    -14.902728306430475,
    -8.240123269450363,
    -5.75573850524555,
    -9.805011198930172,
    -13.246764754039141,
    -5.598423520463654,
    -5.110436083941234,
    -4.199797316774826,
    -9.774683427964304,
    -2.6691939193978,
    -1.7150174308423394,
    -0.011285765885708551,
    0.8097577945539824,
    -3.884132749091803,
    -3.4187490957989706,
    -6.812853918909389,
    -0.4646208238325027,
    -7.408791887140479,
    -0.9397402694575136,
    -11.324270498206488,
    -9.986115968820561,
    -12.811108864190855,
    -0.007603991765596708,
    0.18420630923844752,
    -3.7180951491226946,
    -6.898061280167507,
    0.04004664211208813,
    0.4502723177630706,
    0.04779352723206222,
    0.28101078154397263,
    -3.1395089483640493,
    1.6577086893560966,
    -0.05350242806229751,
    2.6720465010384933,
    -6.5640288260856465,
    -3.9976339018600515,
    -1.9859461315032945,
    -2.7911321192338687,
    -6.998794495951425,
    -15.706527298752226,
    -16.729448483693034,
    -15.183084739872218,
    -45.116269438117376,
    1.6192002711825737,
    -0.46799489385082776,
    1.2299346738915076,
    1.483096901739748,
    -4.770010126111819,
    -10.952709974659758,
    -19.138811846822996,
    -1.9049131685845906,
    -2.099890503825736,
    1.2243908717476664,
    -5.529038761883837,
    -16.44961767832669,
    2.6613954254483,
    2.7433993607711624,
    4.152560218756995,
    1.6865287172817909,
    -3.096680231769249,
    -1.6082760348811245,
    1.1477020199244847,
    -1.949316797515935,
    -5.081219160953399,
    -2.0186748171923705,
    -6.360509836195327,
    2.404799978534022,
    -9.743933397336653,
    -20.7334153842879,
    -1.501821907123219,
    2.8435042393293535,
    3.17693044082611,
    4.628810293156194,
    7.030269458120889,
    3.8863745371938205,
    2.0880205515785515,
    1.4297475208862234,
    4.117695729546554,
    -3.88385970851698,
    3.4094151657400387,
    -8.989152120496895,
    -11.081801087538413,
    -6.8965031534553765,
    -5.858561059142672,
    -1.7956231012345196,
    -45.91800181738655,
    -1.4938284451732786,
    -7.444784143789063,
    -11.804562861183744,
    -2.500311730026947,
    -15.991475870204294,
    -2.3874408316112397,
    0.7147329580448224,
    -4.455556691381948,
    -1.0191584189912242,
    0.8252362644976423,
    -2.388513363221674,
    1.133901482979157,
    -1.7599711904132471,
    -21.577142244778834,
    -1.5526786061625655,
    -7.461091786377599,
    -11.004993858816011,
    -8.578559414491536,
    -15.456778878938131,
    -1.0341823428788357,
    -18.394715210357603,
    -6.797347202583026,
    -4.398883613112847,
    -9.995298655209927,
    -16.11668242152601,
    -19.655881525000353,
    -8.600001741454305,
    -21.777717039014206,
    -3.065885727464356,
    0.8520872684803839,
    -6.113198057643597,
    -6.2814786679802195,
    -6.150862889407144,
    -6.942619048337668,
    -5.480190314437534,
    -8.892524026941024,
    -2.4473830602869655,
    -3.45966350984965,
    4.290608682114695,
    -26.468872889664667]
watchTreePreviousRange = 0
watchTreePreviousValid = False
def watchTreePredict(front2: number, valid2: number, previous6: number, left21: number, right7: number, candidate2: number):
    x5 = [front2, valid2, previous6, left21, right7, candidate2]
    node = 0
    # Fitted depth 7; bound traversal independently of supplied arrays.
    for depth in range(9):
        feature = watchTreeFeature[node]
        if feature < 0:
            return watchTreeValue[node]
        node = watchTreeLeft[node] if x5[feature] <= watchTreeThreshold[node] else watchTreeRight[node]
        if node < 0 or node >= len(watchTreeFeature):
            return -1000000
    return -1000000
def observeWatchTree():
    global running, watchTreePreviousValid, watchTreePreviousRange
    if not running or remoteManual or followEnabled or followModeSelected:
        watchTreePreviousValid = False
        return
    rawRange = currentDistance()
    front3 = max(0, min(220, rawRange))
    valid3 = 1 if rawRange > 0 else 0
    if not watchTreePreviousValid:
        watchTreePreviousRange = front3
        watchTreePreviousValid = True
        return
    left22 = lastMotorLeft / 100
    right8 = lastMotorRight / 100
    best = 0
    bestScore = -1000000
    scores: List[number] = []
    for candidate3 in range(7):
        score2 = watchTreePredict(front3,
            valid3,
            watchTreePreviousRange,
            left22,
            right8,
            candidate3)
        scores.append(Math.round(score2 * 1000))
        if score2 > bestScore:
            bestScore = score2
            best = candidate3
    # Proposed IDs: 0 forward, 1 left curve, 2 right curve, 3 pivot left,
    # 4 pivot right, 5 reverse, 6 stop. NO proposal is executed or queued.
    # guard=1 means missing/near sonar: for display only, not a new safety rule.
    serial.write_line("WATCHTREE," + str(input.running_time()) + "," + str(rawRange) + "," + str(watchTreePreviousRange) + "," + str(lastMotorLeft) + "," + str(lastMotorRight) + "," + str(best) + "," + str(Math.round(bestScore * 1000)) + "," + str((1 if valid3 == 0 or rawRange <= STOP_CM else 0)) + "," + scores.join(":"))
    watchTreePreviousRange = front3
serial.write_line("BUILD," + AUDIO_BUILD)
serial.write_line("WATCHTREE_MODEL,SYNTHETIC_REWARD_TREE,NO_MOTOR_AUTHORITY,USB_ONLY,NOT_PERSISTENT")

def on_forever17():
    observeWatchTree()
    basic.pause(250)
basic.forever(on_forever17)

# v2.64: Bluetooth transport and Event phone receiver removed by user request.

# Frozen unfinished synthetic checkpoint. PARKED WATCH ONLY; never dispatch actions.
driveWatchW0: List[number] = [0.253064113297944, 0.06277746173984856, -8.874956e-318, 0.4214425707373011, -0.9415565086411471, -0.04224427474525322, -0.08873761727269557, -0.8831809692498649, 0.02803616363358833, 0.30425111262871535, -0.30340346475747215, 0.28905558518675156, 0.02659360961490959, -2.2934296e-316, 5.24297e-317, 0.5838015229371323, -1.99906184e-316, -0.06777824767708861, 0.14094325778868214, 0.20571742987434677, -1.012674768836902, -0.0753646618599656, -0.23071987349353992, -2.0063165993308107, 0.5350515799675467, 0.6259628302327053, -1.97917065e-316, -0.2351056514709531, 0.15034794910561536, 0.10832032374736598, 0.14505810516729525, 0.0010180962348598844, 0.21693379581414848, 0.4615848953034497, 0.2433072684019518, 0.4012345822074278, 0.03167572488351918, 2.77018833e-316, 1.80576918e-316, -0.457528185148263, -3.0263364e-316, -0.33684581121978696, -0.02443492368585831, 0.12694786135197062, 0.14864595737650824, 0.5064220321205061, -0.22366006985489748, 0.3235503852634908, 0.1059876001034681, 0.09373118212080446, -9.2837203e-317, 0.250484868926179, 0.03283199772237033, 0.06638679283409639, -0.14623287402947968, 0.593908474129177, 0.38612669203320543, 0.28845717085995737, 0.012956994511255752, 0.1656522201953251, -0.7445183987432313, 6.9001766e-317, -8.5218923e-317, 0.21611190056574156, 6.836055e-318, 0.13910162835479953, 0.11440210316300899, -0.45778355003398735, -0.7214030972570911, 0.03230714013037256, -0.10444197506710459, -0.36397119307768044, -0.13471485200043548, -0.47702628541855, 2.2616473e-317, -0.5025117824799987, -0.21598953002817298, 0.3013668562129337, 0.2569465695269491, -0.38222318571698705, 0.39830403673682324, 0.20058256036765296, 0.19958569034903617, 0.16118688335284542, -0.6044638006717223, 2.91528143e-316, 3.2395524e-317, -0.5176402656530493, -3.832933e-317, 0.058383306588858194, -0.5716602653225424, -0.27970750199932987, -0.08943317944777322, -0.27889720682100394, -0.24362027476800843, -0.004985091660340012, 0.15248178221222353, -0.32802160396596536, 2.59787133e-316, -0.10058762459467592, -0.1932477924807868, 0.11875207649957671, 0.07105919398759629, -0.32360250978765104, -0.3275038435386113, 0.17422790278953929, 0.8257514633762291, -0.030520594462217818, 0.20051813823905548, -1.0334346e-317, 1.3458229e-316, -0.054266441848301865, -1.7821244e-316, -0.03502626441086878, -0.1722959359004194, -0.04199896504191587, 0.5899526949785287, -0.2704905537589694, -0.15585966398533052, -0.02406210548198867, -0.045745012743004854, -0.5637392093806299, 7.4737705e-317, 0.28864420715048855, 0.11223458488643846, 0.38367182706183395, 0.3629128853967631, 0.22955148517288282, -0.005239071522838713, 0.061349288079911135, -0.28499977584753455, -0.5297124198804466, -0.030901123014918635, -6.9119482e-317, 2.15190406e-316, 0.21700069011829, -4.313574e-317, -0.3200024843249601, 0.05286809137756856, 0.46703931436379087, -0.04647101344838967, 0.6093444697299155, 0.5755712297003714, 0.11902548794594682, 0.3426805930862391, -0.17822473226946972, -5.9763317e-317, 0.7364700738907607, -0.16482141575943418, 0.314148757640717, 0.8121509999003945, -0.11156067191204506, 0.17368112266128027, -0.39926388295813003, 0.708567026315899, -0.02770863621498251, -0.4721938043551373, -2.20827724e-316, 1.7785622e-316, -0.31706145107857764, 2.71700384e-316, -0.1644629237704034, 0.17923940675341934, -0.5837773807468429, -0.24841087467384762, -0.39728890962256214, 0.36598005929779387, 0.30555629559415337, 0.09655056480490873, -0.2560239896484443, 6.2780843e-317, -0.25186772949674074, -0.07916415650353731, 0.22017556635097754, 0.03986006093441911, -0.518716758261091, -0.02912572541742147, 0.30643632705566576, 0.3713263823134191, 0.22136985369595497, 0.5913472443079147, -1.530376e-317, -1.0823997e-316, 0.02593263335974313, 7.9281953e-317, -0.04966267345793376, 0.3642856879687765, -0.0646379677182157, -0.15899688106959511, -0.09219314605117233, 0.3476739020082276, 0.0033872222483181066]
driveWatchB0: List[number] = [-0.21476112537772826, -0.023687263787007133, -0.2615872981511548, 0.09046014891481412, 0.243413872070471, 0.08696366252149759, 0.4148094834871251, 0.14507731998166484, 0.22212989315771445, 0.06563007463295059, 0.26322153082196004, 0.11408913314060479, 0.15838843078049283, -0.2929094862089308, -0.3974794560610296, 0.3538535626234418, -0.3852432146629543, 0.6030377615877892, -0.1648142091540384, 0.2562694416935398, 0.06547031381942675, -0.10920625612520674, 0.36229474701779285, -0.0016845820873044846]
driveWatchW1: List[number] = [-0.24767836086484737, -0.21092457272402493, -0.4454788380239183, -0.09171710642361078, 2.4282777e-316, 2.5896115e-317, -0.3068631342966908, -0.41438553149002555, -0.20752615048823647, 0.2899961285997525, -0.30423157231406567, 0.138935773570464, 0.027413799599253164, 0.08813386764565764, -0.08541879248269565, -0.11788770022875773, -2.842788e-316, -3.5115824e-317, -0.9501553989691642, -0.24394186015117986, -0.5448427478376887, -0.3107977614988793, 0.5608324007350753, -0.7155676087108211, 3.636286e-317, 8.58197e-317, 2.80544856e-316, 1.46697527e-316, -2.182171e-317, -2.5262922e-316, -2.28626175e-316, 3.2380806e-317, -2.47749e-318, 2.45833973e-316, -1.45500944e-316, -1.3355839e-316, -0.064774734146853, 0.30419883699325745, 0.40445126472126375, -0.5216342005531214, -1.57500104e-316, -1.18450164e-316, -0.32823028858882125, -0.2519130498063567, 0.4179495963455685, 0.03331370185398624, -0.09103541835194082, 0.49637603193466523, -0.6742610542229462, -0.1394436159994523, 0.19600261265658028, 0.8728564715761878, 7.031705e-318, 2.9770818e-316, 0.026528505522575883, 0.31868771850919886, 0.40029938931560577, -0.1948215312932912, -0.5614693819454831, -0.005231051346269449, 0.1340884809185502, 0.39736846974618323, -0.17134985681940054, 0.5580670533902102, 2.1997404e-316, 1.0597663e-316, -0.07866762931747344, 0.0787520152298049, 0.4218372493582674, 0.24120801857966187, 0.3139020939423346, 0.5009285330072327, 0.2361657221011293, -0.1485403908789424, 0.06559719754122981, 0.18941945386852568, -2.38267338e-316, 5.3986054e-317, 0.257921354520473, 0.320872104922635, 0.48875648000534455, 0.3529740139040301, -0.15917441471280647, 0.44963373032348697, -0.8647343287507391, -0.17404847334021106, 0.20735414600602453, 0.14449710679093733, 1.574054e-317, 1.59524133e-316, 0.3907350310876002, 0.4345764438996516, 0.912065293667348, -0.8079849272002474, -0.7438245810664149, -0.025545160428105212, -0.031314063642205264, -0.2824481823251238, 0.0370050757770378, 0.32971397448454065, 2.03455097e-316, -7.974495e-317, 0.039792298500582544, -0.2343771543781997, -0.18870974315215938, -0.25897322137175877, -0.31430758246475965, 0.27707736694354285, -0.16104534064147666, 0.1369865228844299, -0.5591307286713899, 0.09489483235295172, -8.45668e-318, -1.2565636e-316, 0.11079898186186435, -0.12838541597169048, -0.12478042864823798, -0.3514610717560103, 0.534641546585624, -0.22565195485697642, -0.05536020414545507, 0.16415251589976493, -0.15509887476131543, 0.5663621214636642, -1.50036274e-316, 1.44987057e-316, -0.12963216872092187, 0.11710756041382722, 0.375776772062732, 0.23603723650417682, 0.0810947501811441, 0.28964251432531035, -0.15614856946184952, 0.10370737183519384, -0.4237207731186881, 0.0017779259474923232, -6.795365e-317, 1.9001641e-316, -0.41058348795119093, -0.14555876640530827, -0.47224854115384185, 0.07743756664789479, -0.020871879317267698, -0.30983957440159443, -0.08777121780625817, -0.48439799589837196, 0.6233658810281073, 0.6978479873044109, 1.367125e-317, -1.52591246e-316, 0.2841520020315825, 0.5171390003304139, -0.08035338608710937, -0.9008822748284793, -0.684955843683361, -0.7843458889208913, 1.62178353e-316, 6.9290143e-317, -2.91146393e-316, 5.569476e-317, 8.579094e-318, -1.185958e-316, -1.51117236e-316, 2.47919725e-316, 1.2949593e-316, -2.9840148e-316, 2.49179316e-316, -8.6211155e-317, -5.366988e-317, 1.5741217e-316, -6.7827437e-317, 1.1724425e-316, 1.935824e-316, 9.9357743e-317, 1.33944606e-316, 2.5178201e-316, -1.9637013e-316, -2.8386439e-316, -2.069527e-318, 3.347117e-317, 0.8567024886019358, 0.07373888978212753, 0.6990374366734364, -0.9638890599178773, -2.15539814e-316, 9.709605e-317, 0.5754680319655191, 0.37461909398870075, -0.2538892149184972, 0.49641853412052034, 0.8492970515487358, 0.3020878749397887, -1.13632905e-316, 1.0514936e-316, -1.9708427e-316, 1.95964977e-316, 1.56635203e-316, -1.89358e-317, -2.04683186e-316, 4.776831e-317, -1.26556585e-316, -6.5656616e-317, -2.45411635e-316, 1.1777436e-316, 1.1583389939232023, 0.45219520319633344, 0.9852627661207851, -0.5309892877431794, 5.14566e-317, -8.3639e-319, -0.9063873399641386, 0.49502548765454363, -0.012377498628698974, 0.3482498022390208, 0.4929747208170999, -0.6088516401933983, -0.4684250834014144, -0.15181519107044125, -0.5478236105214179, 0.010037530278379744, 5.0308e-319, 6.4555413e-317, 0.6720154833915286, -0.24552624798871445, 0.7468775507453124, -0.29904855547339837, -0.5601606786803802, 0.3341618042199501, 0.4680266792482616, 0.29278569147515165, 0.28847162843372637, -0.6106594404246247, -1.7925224e-316, -6.3517114e-317, 0.40893750502938947, 0.13819728303389192, -0.22569276256053136, 0.026178908117633688, 0.1959451757750942, -0.025926834847972324, -0.7420168136134193, -1.0656769484292845, 0.3654545370802201, 0.8955497042338647, 1.53447956e-316, 2.2297593e-317, 0.6632003842138391, 0.4441017913827288, -0.8433869349372956, -1.1855720059964452, -0.7446895407765731, -0.5772159526313612, 0.34486023161215823, -0.5240832658154905, -0.6222918036806179, 0.046169517956042315, -2.84272596e-316, 1.9060951e-316, 0.6290814355464347, -0.36484964571247974, 0.2251626635666664, -0.16259076778258738, 0.27331664795549315, 0.16215640031999978, 0.012157111398269409, 0.3957715505543083, 0.5215281135019885, -0.08450619789310392, 8.039173e-317, 6.400242e-317, 0.07234548090531313, -0.23926253166737388, 0.17843124210268355, 0.5334442406909251, 0.12817425351244466, 0.24163566410548637, -2.0046759344780223, -1.1011490071497845, 0.6157457717015854, -0.011214515377125237, -1.39240757e-316, -2.99855604e-316, 1.088198375269403, 0.24566983054923403, -1.4709896271130745, -0.8310382538294978, -0.9299021945687175, -0.3810336983481617]
driveWatchB1: List[number] = [0.3745328006042482, 0.47160981231218085, 0.4885425085983137, -3.164290344944751e-05, -0.3506685160885821, -0.11828522042418145, 0.14529705926949032, 0.39757384203917184, 0.3632194250546236, 0.23211441659498358, 0.34447647874114634, 0.28347715058715367]
driveWatchW2: List[number] = [0.9807542021107007, -0.6805398768320382, -0.026150542306042447, -1.4271556362477678, -0.7733517495701765, 0.012232138750152102, 1.2415942903314892, 0.30882170893809213, -0.05390190339439997, -0.28565632502819355, -0.9077194340137046, 0.19041545790123887, -0.19059517037592955, -0.21695935738648375, 1.7923821005709648, -1.3841043523522267, -0.7750714534641789, -0.2983797813728854, -0.05679969324534095, -1.0032465126381247, -0.7887373647120708, 0.22836613274871848, 0.3563520137484321, 0.43927103375938303, 0.7487863161926127, 0.686493424456942, -0.5458033953607243, -0.7390043571543904, 2.548673e-317, 2.17388415e-316, -2.177915e-318, -3.016229e-317, -1.6924798e-316, 1.5625532e-316, -1.62755757e-316, 2.5021743e-316, 2.65589993e-316, 1.5103532e-316, 2.1935156e-316, 4.8467405e-317, 1.40804065e-316, -2.3225152e-316, -0.5937135708798523, 0.6041964144461837, -0.7473258219933331, 0.647583505002625, -0.09238342625488698, 0.6386117941229152, -1.481614129693636, 0.49768769947325997, -0.4156771673377155, -0.5416475902907021, 0.21089512900229, 0.33451878166946947, 0.007593272102063215, 0.07586737243559492, 0.3449758419799247, -0.08060436620086789, 0.552668453202682, 0.03933247821927442, -0.5310049053998648, 0.1869071513168122, -1.2703237356337862, 0.36627524457007316, 0.13744599950083278, -0.37498600717611363, -0.7224335321543226, -0.3810215860948735, -1.0236669966123175, 0.07690219477980233, -0.2223199821005973, -0.3652162059785871, -0.19904189920797347, -1.2232098548249746, -0.4282673528242053, -0.2861874583249991, 0.2708195444575266, -0.1347846001560783, 0.25308907902721717, -0.03708441534826745, 0.04044859025521443, -0.5803375473146342, -0.5648795944092558, -0.4915438816286342]
driveWatchB2: List[number] = [-0.16861988865918232, -0.34455733130493066, -0.3502181933765236, 0.40655831110803403, 0.36950980151757074, -0.7330901139251739, -0.3062303078021368]
driveWatchPrevious = -1
driveWatchLastAt = -1000
def driveWatchLayer(values: List[number], weights: List[number], biases: List[number], outputs: number, relu: bool):
    result: List[number] = []
    for column in range(outputs):
        total = biases[column]
        for row in range(len(values)):
            total += values[row] * weights[row * outputs + column]
        result.append(max(0, total) if relu else total)
    return result

def observePipDriveCheckpoint():
    global driveWatchPrevious, driveWatchLastAt
    # Keep experimental compute out of all active run/countdown/recovery paths.
    if not logoControlsAllowed() or startRequested or dockRequested or learnRequested or comeRequested or flashBusy:
        driveWatchPrevious = -1
        return
    now = input.running_time()
    if now - driveWatchLastAt < 1000:
        return
    driveWatchLastAt = now
    front = currentDistance()
    if front <= 0:
        driveWatchPrevious = -1
        return
    if driveWatchPrevious < 0:
        driveWatchPrevious = front
        return
    # Parked inputs only: no previous movement actions, so command fractions0.
    values = [min(220, front) / 220, 1, min(220, driveWatchPrevious) / 220, 0, 0, 0, 0, 0]
    driveWatchPrevious = front
    first = driveWatchLayer(values, driveWatchW0, driveWatchB0, 24, True)
    second = driveWatchLayer(first, driveWatchW1, driveWatchB1, 12, True)
    logits = driveWatchLayer(second, driveWatchW2, driveWatchB2, 7, False)
    best = 0
    for index in range(1, 7):
        if logits[index] > logits[best]:
            best = index
    # Reporting only. Does not call setWheels or any navigation action.
    serial.write_line("PIPDRIVE,CHECKPOINT_UNEVALUATED,PARKED_ONLY,NO_AUTHORITY," + str(best))

def on_forever19():
    observePipDriveCheckpoint()
    basic.pause(250)
basic.forever(on_forever19)


# PIP1 browser control. Uses the established encrypted/bonded BLE stack;
# protocol epoch is a cancellation tag, NOT authentication or encryption.
browserHelloReady = False
browserSession = False
browserEpoch = 0
browserLastPacketAt = -1000
browserArmRequested = False
browserArmEpoch = -1
browserArmUntil = -1
BROWSER_LEASE_MS = 600
browserSpeedRequested = 0
browserSpeedEpoch = -1

def browserAccessoryAllowed():
    if not bleConnected or not browserHelloReady or running or startupPending or startupWarning or startupScanning:
        return False
    if remoteManual:
        return browserSession and browserEpoch == controlEpoch and input.running_time() - browserLastPacketAt < BROWSER_LEASE_MS
    return not browserSession and logoControlsAllowed()

def browserAccessoryLine(fields: List[str]):
    global headlightPreference, browserSpeedRequested, browserSpeedEpoch
    if len(fields) < 3 or fields[0] != "P1" or fields[2] != str(controlEpoch) or not browserAccessoryAllowed():
        return
    if len(fields) != 4 or remoteDirection != "" or lastMotorLeft != 0 or lastMotorRight != 0:
        return
    for settingIndex in range(5):
        if fields[3] == str(speedPowers[settingIndex] if fields[1] == "V" else settingIndex):
            if fields[1] == "V":
                browserSpeedRequested = settingIndex + 1
                browserSpeedEpoch = controlEpoch
            elif settingIndex < 3:
                if fields[1] == "J":
                    headlightPreference = settingIndex
            return

def browserSpeedStep():
    global browserSpeedRequested, speedLevel, driveSpeed, adaptiveForwardPower
    powerRequest = browserSpeedRequested
    requestEpoch = browserSpeedEpoch
    browserSpeedRequested = 0
    if powerRequest <= 0 or requestEpoch != controlEpoch or not browserAccessoryAllowed() or remoteDirection != "" or lastMotorLeft != 0 or lastMotorRight != 0:
        return
    # Settings only: never calls a motion helper or arms any mode.
    speedLevel = powerRequest
    driveSpeed = speedPowers[speedLevel - 1]
    adaptiveForwardPower = min(adaptiveForwardPower, driveSpeed)
    markSettingsChanged()

def browserHandleLine(line: str):
    global browserHelloReady, browserArmRequested, browserArmEpoch, browserLastPacketAt, remotePressurePercent, remoteSteering, browserAutoMode, browserSignal, autonomousEnabled, sadContinuous, followModeSelected, startupPending
    # Short complete ASCII messages only. Invalid messages never renew leases.
    if line == "P1,X":
        bleStopAll()
        return
    if not bleConnected or len(line) > 32:
        return
    if line == "P1,H":
        browserHelloReady = True
        return
    if not browserHelloReady:
        return
    if line == "P1,Q":
        return
    # This HEX accepts only explicit browser RC arming.
    if line == "P1,A" or line == "P1,Q":
        if running or remoteManual or startupPending or startupWarning or startupScanning or browserSession or browserAutoMode:
            return
        if line == "P1,Q":
            entryEpoch = controlEpoch
            bleStopAll()
            if controlEpoch != entryEpoch + 1:
                return
            autonomousEnabled = True
            sadContinuous = True
            followModeSelected = False
            browserAutoMode = True
            browserLastPacketAt = input.running_time()
            startupPending = True
        else:
            browserArmRequested = True
            browserArmEpoch = controlEpoch
        return
    fields = line.split(",")
    if len(fields) == 4 and fields[0] == "P1" and fields[1] == "I" and fields[2] == str(controlEpoch):
        if fields[3] == "1" or fields[3] == "2":
            signal = 1 if fields[3] == "1" else 2
            browserSignal = 0 if browserSignal == signal else signal
        return
    if len(fields) >= 2 and (fields[1] == "V" or fields[1] == "J" or fields[1] == "U"):
        browserAccessoryLine(fields)
        return
    if len(fields) < 3 or fields[0] != "P1" or not (browserSession or browserAutoMode) or fields[2] != str(controlEpoch) or (not browserAutoMode and browserEpoch != controlEpoch):
        return
    if input.running_time() - browserLastPacketAt >= BROWSER_LEASE_MS:
        bleStopAll()
        return
    if len(fields) == 3 and fields[1] == "K":
        browserLastPacketAt = input.running_time()
        return
    if browserAutoMode:
        return
    if len(fields) == 3 and fields[1] == "S":
        browserLastPacketAt = input.running_time()
        if remoteManual:
            # Key release is an immediate zero, not the legacy coast/brake path.
            remoteHalt("REMOTE_READY", False)
        return
    if (len(fields) == 4 or len(fields) == 5) and (len(fields[1]) == 1 and "FBLR".index_of(fields[1]) >= 0):
        pressurePercent = parse_float(fields[3])
        if not (pressurePercent >= 1 and pressurePercent <= 100):
            return
        steering = 0 if len(fields) == 4 else parse_float(fields[4])
        if not (steering >= -90 and steering <= 90) or (steering != 0 and fields[1] != "F" and fields[1] != "B"):
            return
        if remoteManual:
            browserLastPacketAt = input.running_time()
            remoteSteering = steering
            remotePressurePercent = pressurePercent
            remoteCommand(fields[1])
        return

def browserControlStep():
    global browserArmRequested, browserSession, browserEpoch, browserLastPacketAt, manualStartRequested, startupPending, stopReason, browserArmUntil, remoteManual, remoteNeedsRelease
    if browserAutoMode:
        # AUTO keeps all native obstacle/scan rules, plus the browser lease.
        # Navigation may change controlEpoch; keepalives use current telemetry.
        if not bleConnected or input.running_time() - browserLastPacketAt >= BROWSER_LEASE_MS or not (running or startupPending or startupWarning or startupScanning or closeSearchPending or obstacleRecoveryRequested or hazardEscapePending):
            bleStopAll()
        return
    if browserArmRequested:
        requestedEpoch = browserArmEpoch
        browserArmRequested = False
        if not bleConnected or not browserHelloReady or requestedEpoch != controlEpoch or running or remoteManual or startupPending or startupWarning or startupScanning or browserSession:
            return
        entryEpoch = controlEpoch
        bleStopAll()
        if not bleConnected or not browserHelloReady or controlEpoch != entryEpoch + 1:
            return
        browserEpoch = controlEpoch
        browserSession = True
        browserLastPacketAt = input.running_time()
        manualStartRequested = False
        startupPending = False
        browserArmUntil = input.running_time() + 5000
        stopReason = "BROWSER_STATIONARY_COUNTDOWN"
    if browserSession:
        if running or startupPending or startupWarning or startupScanning:
            bleStopAll()
            return
        if not bleConnected or browserEpoch != controlEpoch or input.running_time() - browserLastPacketAt >= BROWSER_LEASE_MS:
            bleStopAll()
            return
        if not remoteManual and input.running_time() >= browserArmUntil:
            if input.running_time() - sonarUpdatedAt > 200:
                bleStopAll()
                stopReason = "BROWSER_ARM_SAMPLER_STALE"
                return
            remoteManual = True
            # No direction is retained across arming; a new press is required.
            remoteNeedsRelease = False
            stopReason = "REMOTE_READY"
            setWheels(0, 0)

def browserMode():
    if browserSession and not remoteManual:
        return "C"
    if startupPending or startupWarning:
        return "C"
    if startupScanning:
        return "G"
    if browserAutoMode:
        return "A"
    if browserSession and remoteManual:
        if remoteNeedsRelease:
            return "L"
        if remoteDirection != "":
            return "M"
        return "R"
    if running:
        return "A"
    return "S"

def browserTelemetryLine():
    return "T,2726," + str(controlEpoch) + "," + browserMode() + "," + str(currentDistance()) + "," + str(lastMotorLeft) + "," + str(lastMotorRight) + "," + str(driveSpeed) + "," + str(headlightPreference * 3)

def on_browser_connected():
    global bleConnected, browserHelloReady
    bleConnected = True
    browserHelloReady = False
    bleStopAll()

def on_browser_disconnected():
    global bleConnected, browserHelloReady
    bleConnected = False
    browserHelloReady = False
    bleStopAll()

def on_browser_uart():
    line = bluetooth.uart_read_until(serial.delimiters(Delimiters.NEW_LINE))
    browserHandleLine(line)

def browser_control_worker():
    browserControlStep()
    browserSpeedStep()
    basic.pause(20)

def browser_telemetry_worker():
    if bleConnected and browserHelloReady:
        # Only this background fiber transmits; no BLE write in a motor path.
        bluetooth.uart_write_string(browserTelemetryLine() + "\n")
    basic.pause(200)

bluetooth.start_uart_service()
bluetooth.on_bluetooth_connected(on_browser_connected)
bluetooth.on_bluetooth_disconnected(on_browser_disconnected)
bluetooth.on_uart_data_received(serial.delimiters(Delimiters.NEW_LINE), on_browser_uart)
basic.forever(browser_control_worker)
basic.forever(browser_telemetry_worker)


