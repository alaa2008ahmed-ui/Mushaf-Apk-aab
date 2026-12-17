import React, { useCallback } from 'react';
import * as THREE from 'three';
import { HARAM_LANDMARKS } from './masjidHaram3DData';
import type { GraphicsQualityPreset } from '../shared/performance/threePerformanceOptimizer';
import type { MasjidHaram3DViewerProps, TourViewMode } from './viewer/viewerTypes';
import { reassertScreenWakeLock, useKeepScreenAwake } from '../../hooks/useWakeLock';
import { useHaramViewerNavigation } from './viewer/useHaramViewerNavigation';
import { useHaramThreeEngine } from './viewer/useHaramThreeEngine';
import { ProjectedPinsOverlay } from './viewer/components/ProjectedPinsOverlay';
import { UmrahTourTopAndTahallulOverlay } from './viewer/components/UmrahTourTopAndTahallulOverlay';
import { KaabaInteriorHud } from './viewer/components/KaabaInteriorHud';
import {
  SelectedLandmarkBanner,
  WalkJoystickOverlay,
} from './viewer/components/LandmarkAndWalkOverlay';
import { UmrahTourDock } from './viewer/components/UmrahTourDock';
import { HaramBottomDock } from './viewer/components/HaramBottomDock';
import { MakkahLivePrayerOverlay } from './viewer/components/MakkahLivePrayerOverlay';

export type { MasjidHaram3DViewerProps };

export const MasjidHaram3DViewer: React.FC<MasjidHaram3DViewerProps> = ({
  s3d,
  onClose,
  initialFocus = 'exterior',
  tourOnly = false,
}) => {
  const {
    isEn,
    isRTL,
    surfaceHudBg,
    refs,
    engineSetters,
    state,
    setters,
    actions,
  } = useHaramViewerNavigation({
    s3d,
    onClose,
    initialFocus,
    tourOnly,
  });

  useHaramThreeEngine({
    initialFocus,
    tourOnly,
    isEn,
    refs,
    setters: engineSetters,
    handleSelectGate: actions.handleSelectGate,
    handleTourStop: actions.handleTourStop,
  });

  useKeepScreenAwake(
    tourOnly ||
      state.dockTab === 'tour' ||
      state.tourPlaying ||
      state.gateRoutePlaying,
    'umrah-tour'
  );

  const handleCloseHotspot = useCallback(() => {
    setters.setSelectedInteriorHotspot(null);
  }, [setters]);

  const handleCloseLandmarkBanner = useCallback(() => {
    actions.stopGateRouteTour(false);
    setters.setSelectedGate(null);
    setters.setSelectedLandmark(null);
  }, [actions, setters]);

  const handleToggleTourViewAndRefocus = useCallback(() => {
    const next: TourViewMode =
      refs.tourViewModeRef.current === 'overhead' ? 'closeup' : 'overhead';
    setters.setTourViewMode(next);
    refs.tourViewModeRef.current = next;
    if (refs.modeRef.current !== 'orbit') setters.setMode('orbit');
    refs.camAnimRef.current.active = false;
    refs.tourCamDetachedRef.current = false;
    refs.tourFollowCamRef.current = true;
  }, [refs, setters]);

  const handleToggleDockExpanded = useCallback(() => {
    setters.setDockExpanded((v) => !v);
  }, [setters]);

  const handleToggleTourPlayPause = useCallback(
    (umrahCompleted: boolean) => {
      reassertScreenWakeLock();
      if (umrahCompleted) {
        actions.handleTourStop(0, true);
        return;
      }
      const next = !refs.tourPlayingRef.current;
      if (next) {
        if (refs.modeRef.current !== 'orbit') setters.setMode('orbit');
        refs.camAnimRef.current.active = false;
        refs.tourCamDetachedRef.current = false;
        refs.tourFollowCamRef.current = true;
        setters.setTourDockVisible(false);
        refs.tourDockVisibleRef.current = false;
      } else {
        refs.tourFollowCamRef.current = false;
        setters.setTourProgress(
          THREE.MathUtils.clamp(refs.tourProgressRef.current, 0, 1)
        );
      }
      setters.setTourPlaying(next);
      refs.tourPlayingRef.current = next;
    },
    [actions, refs, setters]
  );

  const handleCycleSpeed = useCallback(() => {
    setters.setTourSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1));
  }, [setters]);

  const handleToggleQualityMenu = useCallback(() => {
    setters.setQualityMenuOpen((v) => !v);
  }, [setters]);

  const handleSelectQualityFromTour = useCallback(
    (preset: GraphicsQualityPreset) => {
      setters.setQualityPreset(preset);
      setters.setQualityMenuOpen(false);
    },
    [setters]
  );

  const handleCycleLighting = useCallback(() => {
    setters.setLighting((p) =>
      p === 'day' ? 'sunset' : p === 'sunset' ? 'night' : 'day'
    );
  }, [setters]);

  const handleRefocusTourCamera = useCallback(() => {
    if (refs.modeRef.current !== 'orbit') setters.setMode('orbit');
    refs.camAnimRef.current.active = false;
    refs.tourCamDetachedRef.current = false;
    refs.tourFollowCamRef.current = true;
  }, [refs, setters]);

  const handleSwitchToLandmarksTab = useCallback(() => {
    actions.stopGateRouteTour(true);
    setters.setTourPlaying(false);
    setters.setTourDockVisible(true);
    refs.tourDockVisibleRef.current = true;
    setters.setDockTab('landmarks');
  }, [actions, refs, setters]);

  const handleSwitchToGatesTab = useCallback(() => {
    setters.setTourPlaying(false);
    setters.setTourDockVisible(true);
    refs.tourDockVisibleRef.current = true;
    setters.setDockTab('gates');
  }, [refs, setters]);

  const handleSwitchToSettingsTab = useCallback(() => {
    actions.stopGateRouteTour(true);
    setters.setTourPlaying(false);
    setters.setTourDockVisible(true);
    refs.tourDockVisibleRef.current = true;
    setters.setDockTab('settings');
  }, [actions, refs, setters]);

  const handleToggleMode = useCallback(() => {
    setters.setMode((m) => (m === 'orbit' ? 'walk' : 'orbit'));
  }, [setters]);

  const handleToggleLabels = useCallback(() => {
    setters.setShowLabels((v) => !v);
  }, [setters]);

  const handleToggleSurroundingLandmarks = useCallback(() => {
    setters.setShowSurroundingLandmarks((v) => !v);
  }, [setters]);

  const handleResetView = useCallback(() => {
    setters.setSelectedGate(null);
    setters.setRoofCutaway(0);
    setters.setTourPlaying(false);
    setters.setMode('orbit');
    actions.handleSelectLandmark(HARAM_LANDMARKS[0]);
  }, [actions, setters]);

  const isLiveCongregationTime = Boolean(
    !tourOnly &&
      state.makkahLivePrayerSnap?.active &&
      (state.makkahLivePrayerSnap?.autoLiveEnabled ||
        state.makkahLivePrayerSnap?.isPreview)
  );

  const handleToggleGateRoutePlayPause = useCallback(() => {
    if (isLiveCongregationTime) return;
    if (refs.gateRouteFinishedRef.current) {
      if (refs.selectedGateRef.current && refs.gateRouteOriginRef.current) {
        actions.handleStartGateRouteFromLandmark(
          refs.selectedGateRef.current,
          refs.gateRouteOriginRef.current
        );
      }
      return;
    }
    const next = !refs.gateRoutePlayingRef.current;
    if (next) {
      if (refs.modeRef.current !== 'orbit') setters.setMode('orbit');
      refs.camAnimRef.current.active = false;
      refs.tourCamDetachedRef.current = false;
      refs.tourFollowCamRef.current = true;
      setters.setDockExpanded(false);
    } else {
      refs.tourFollowCamRef.current = false;
    }
    refs.gateRoutePlayingRef.current = next;
    setters.setGateRoutePlaying(next);
  }, [actions, isLiveCongregationTime, refs, setters]);

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none bg-[#0b1220]"
      dir={isRTL ? 'rtl' : 'ltr'}
      onPointerDownCapture={() => {
        if (state.makkahLivePrayerSnap?.autoplayBlocked && !state.makkahLivePrayerSnap?.audioMuted) {
          actions.handleUnlockMakkahAudio();
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (state.makkahLivePrayerSnap?.autoplayBlocked && !state.makkahLivePrayerSnap?.audioMuted) {
          actions.handleUnlockMakkahAudio();
        }
      }}
    >
      <div
        ref={refs.mountRef}
        className="absolute inset-0 w-full h-full"
        style={{ touchAction: 'none' }}
      />

      <div
        ref={refs.fadeOverlayRef}
        style={{ display: 'none', opacity: 0 }}
        className="absolute inset-0 z-[28] bg-black pointer-events-none"
      />

      <ProjectedPinsOverlay
        isEn={isEn}
        tourOnly={tourOnly}
        surfaceHudBg={surfaceHudBg}
        sceneReady={state.sceneReady}
        webglError={state.webglError}
        insideKaaba={state.insideKaaba}
        showLabels={state.showLabels}
        dockTab={state.dockTab}
        tourPhase={state.tourPhase}
        activeTourIdx={state.activeTourIdx}
        selectedTourOrigin={state.selectedTourOrigin}
        selectedGate={state.selectedGate}
        selectedLandmark={state.selectedLandmark}
        selectedInteriorHotspot={state.selectedInteriorHotspot}
        pins={state.pins}
        tourRitualBanner={state.tourRitualBanner}
        pinElsRef={refs.pinElsRef}
        takbirBadgeRef={refs.takbirBadgeRef}
        heroBannerRef={refs.heroBannerRef}
        onClose={onClose}
        onSelectInteriorHotspot={setters.setSelectedInteriorHotspot}
        onSelectTourExteriorLandmark={actions.handleSelectTourExteriorLandmark}
        onSelectGate={actions.handleSelectGate}
        onSelectLandmark={actions.handleSelectLandmark}
      />

      <UmrahTourTopAndTahallulOverlay
        isEn={isEn}
        tourOnly={tourOnly}
        surfaceHudBg={surfaceHudBg}
        sceneReady={state.sceneReady}
        dockTab={state.dockTab}
        tourPhase={state.tourPhase}
        tourDockVisible={state.tourDockVisible}
        tourViewMode={state.tourViewMode}
        heroCharacter={state.heroCharacter}
        activeTourIdx={state.activeTourIdx}
        selectedTourOrigin={state.selectedTourOrigin}
        tahallulStage={state.tahallulStage}
        showTahallulCard={state.showTahallulCard}
        liveLapBadge={state.liveLapBadge}
        tourRitualBanner={state.tourRitualBanner}
        onClose={onClose}
        onSetTourViewMode={setters.setTourViewMode}
        onSelectHeroCharacter={actions.handleSelectHeroCharacter}
        onToggleTourViewAndRefocus={handleToggleTourViewAndRefocus}
        onToggleHeroCharacterInTour={actions.handleToggleHeroCharacterInTour}
      />

      {state.sceneReady && (
        <>
          {state.insideKaaba && (
            <KaabaInteriorHud
              isEn={isEn}
              surfaceHudBg={surfaceHudBg}
              selectedInteriorHotspot={state.selectedInteriorHotspot}
              onExitKaabaInterior={actions.handleExitKaabaInterior}
              onCloseHotspot={handleCloseHotspot}
            />
          )}

          {state.dockExpanded &&
            !state.insideKaaba &&
            state.dockTab !== 'tour' &&
            state.dockTab !== 'gates' &&
            !state.gateRouteOrigin &&
            !isLiveCongregationTime && (
              <SelectedLandmarkBanner
                isEn={isEn}
                surfaceHudBg={surfaceHudBg}
                selectedGate={state.selectedGate}
                selectedLandmark={state.selectedLandmark}
                onEnterFromSelectedGate={actions.handleEnterFromSelectedGate}
                onEnterSafaMarwahWalk={actions.handleEnterSafaMarwahWalk}
                onCloseBanner={handleCloseLandmarkBanner}
              />
            )}

          {state.dockExpanded &&
            !state.insideKaaba &&
            !tourOnly &&
            state.dockTab !== 'tour' && (
              <MakkahLivePrayerOverlay
                isEn={isEn}
                surfaceHudBg={surfaceHudBg}
                snapshot={state.makkahLivePrayerSnap}
                hasTopLandmarkBanner={Boolean(
                  !isLiveCongregationTime &&
                    state.dockTab !== 'gates' &&
                    !state.gateRouteOrigin &&
                    (state.selectedGate ||
                      (state.selectedLandmark &&
                        state.selectedLandmark.id !== 'exterior-overview'))
                )}
                dockExpanded={state.dockExpanded}
                onToggleMute={actions.handleToggleMakkahAudioMute}
                onUnlockAudio={actions.handleUnlockMakkahAudio}
              />
          )}

          {!state.insideKaaba && state.mode === 'walk' && (
            <WalkJoystickOverlay
              isEn={isEn}
              isRTL={isRTL}
              dockExpanded={state.dockExpanded}
              joystickKnob={state.joystickKnob}
              joystickBaseRef={refs.joystickBaseRef}
              walkStateRef={refs.walkStateRef}
              updateJoystickFromEvent={actions.updateJoystickFromEvent}
              resetJoystick={actions.resetJoystick}
            />
          )}

          {state.insideKaaba ? null : state.dockTab === 'tour' &&
            state.tourPhase === 'active' ? (
            state.tourDockVisible &&
            !state.showTahallulCard && (
              <UmrahTourDock
                isEn={isEn}
                isRTL={isRTL}
                surfaceHudBg={surfaceHudBg}
                dockExpanded={state.dockExpanded}
                activeTourIdx={state.activeTourIdx}
                tourProgress={state.tourProgress}
                tourPlaying={state.tourPlaying}
                tourSpeed={state.tourSpeed}
                tahallulStage={state.tahallulStage}
                heroCharacter={state.heroCharacter}
                selectedTourOrigin={state.selectedTourOrigin}
                liveLapBadge={state.liveLapBadge}
                lighting={state.lighting}
                qualityPreset={state.qualityPreset}
                qualityMenuOpen={state.qualityMenuOpen}
                qualityMenuRef={refs.qualityMenuRef}
                progressBarFillRef={refs.progressBarFillRef}
                onClose={onClose}
                onSafeClose={actions.triggerSafeClose}
                onToggleDockExpanded={handleToggleDockExpanded}
                onTourStop={actions.handleTourStop}
                onTogglePlayPause={handleToggleTourPlayPause}
                onSkipStage={actions.handleSkipTourStage}
                onCycleSpeed={handleCycleSpeed}
                onToggleQualityMenu={handleToggleQualityMenu}
                onSelectQualityPreset={handleSelectQualityFromTour}
                onCycleLighting={handleCycleLighting}
                onRefocusCamera={handleRefocusTourCamera}
              />
            )
          ) : state.dockExpanded ? (
            <HaramBottomDock
              isEn={isEn}
              tourOnly={tourOnly}
              surfaceHudBg={surfaceHudBg}
              mode={state.mode}
              dockTab={state.dockTab}
              tourPhase={state.tourPhase}
              lighting={state.lighting}
              showLabels={state.showLabels}
              showSurroundingLandmarks={state.showSurroundingLandmarks}
              qualityPreset={state.qualityPreset}
              gateFilter={state.gateFilter}
              filteredGates={state.filteredGates}
              selectedGate={state.selectedGate}
              selectedLandmark={state.selectedLandmark}
              gateRouteOrigin={state.gateRouteOrigin}
              gateRoutePlaying={state.gateRoutePlaying}
              gateRouteFinished={state.gateRouteFinished}
              gateRouteProgress={state.gateRouteProgress}
              onClose={onClose}
              onSwitchToLandmarksTab={handleSwitchToLandmarksTab}
              onSwitchToGatesTab={handleSwitchToGatesTab}
              onSwitchToSettingsTab={handleSwitchToSettingsTab}
              onToggleMode={handleToggleMode}
              onCycleLighting={handleCycleLighting}
              onToggleLabels={handleToggleLabels}
              onResetView={handleResetView}
              onToggleSurroundingLandmarks={handleToggleSurroundingLandmarks}
              onSelectQualityPreset={setters.setQualityPreset}
              onSelectLandmark={actions.handleSelectLandmark}
              onEnterKaabaInterior={actions.handleEnterKaabaInterior}
              onSetGateFilter={setters.setGateFilter}
              onSelectGate={actions.handleSelectGate}
              onToggleGateRoutePlayPause={handleToggleGateRoutePlayPause}
              onStartGateRouteFromLandmark={
                actions.handleStartGateRouteFromLandmark
              }
              onSelectTourExteriorLandmark={
                actions.handleSelectTourExteriorLandmark
              }
              makkahLivePrayerSnap={state.makkahLivePrayerSnap}
              onToggleMakkahLiveAuto={actions.handleToggleMakkahLiveAuto}
            />
          ) : null}
        </>
      )}
    </div>
  );
};

export default MasjidHaram3DViewer;
