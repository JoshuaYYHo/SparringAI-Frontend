// src/screens/session/SessionDetailScreen.tsx
// Hero video layout with pull-up details and share button

import React, { useRef, useState, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    TouchableWithoutFeedback,
    Animated,
    StatusBar,
    Dimensions,
    Share,
    Platform,
    NativeScrollEvent,
    NativeSyntheticEvent,
    PanResponder,
    Alert,
    ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useVideoPlayer, VideoView } from 'expo-video';
import { RootStackParamList } from '@types';
import { Colors } from '@theme/colors';
import ScoreBadge from '@components/common/ScoreBadge';
import {
    ChevronLeft,
    ChevronUp,
    Play,
    Pause,
    Brain,
    BarChart2,
    Share2,
    Target,
    Award,
    Trash2,
} from 'lucide-react-native';
import { usePullToRefreshMascot, PullToRefreshMascot } from '@components/common/PullToRefreshMascot';
import { useApp } from '@context/AppContext';
import { useSessions } from '@hooks/session/useSessions';

type Props = NativeStackScreenProps<RootStackParamList, 'SessionDetail'>;

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
// Video takes most of the screen minus space for the info bar (~160px) and status bar
const INFO_BAR_H = 160;
const VIDEO_H = SCREEN_H - INFO_BAR_H;

// Have a Prop here probably for these Mock stats

// Stats dynamically generated from jsonDump

const SCROLL_THRESHOLD = 30; // px scrolled before hint fades out

const getScoreDescription = (score: number): string => {
    if (score >= 90) return 'Outstanding performance';
    if (score >= 75) return 'Great session, keep it up';
    if (score >= 60) return 'Solid work, room to grow';
    if (score >= 40) return 'Decent effort, focus on basics';
    if (score >= 20) return 'Keep training, you\'ll improve';
    return 'Early days — stay consistent';
};

const SessionDetailScreen: React.FC<Props> = ({ navigation, route }) => {
    const { session } = route.params;
    const { deleteSession } = useSessions();
    const [isDeleting, setIsDeleting] = useState(false);
    const circle = session.userCircle || null;
    const analysisReady = !!session.analysisText;

    const displayStats = React.useMemo(() => {
        if (!session.jsonDump || Object.keys(session.jsonDump).length === 0) {
            return [];
        }

        const jd = session.jsonDump as any;

        // Check if it's the new nested structure containing "you" and "opponent"
        if (jd.you && jd.opponent) {
            const you = jd.you;
            const opp = jd.opponent;
            const youStats = you.global_stats || {};
            const oppStats = opp.global_stats || {};

            const round = (num: any, decimals: number) => {
                const parsed = Number(num);
                return isNaN(parsed) ? '-' : parsed.toFixed(decimals);
            };

            const statsList: Array<{ label: string; you: string; opp: string }> = [
                {
                    label: 'Total Punches',
                    you: Array.isArray(you.punches_identified) ? String(you.punches_identified.length) : '0',
                    opp: Array.isArray(opp.punches_identified) ? String(opp.punches_identified.length) : '0',
                },
                {
                    label: 'Total Defenses',
                    you: Array.isArray(you.defensive_moves) ? String(you.defensive_moves.length) : '0',
                    opp: Array.isArray(opp.defensive_moves) ? String(opp.defensive_moves.length) : '0',
                },
                {
                    label: 'Combinations Thrown',
                    you: Array.isArray(you.combinations_thrown) ? String(you.combinations_thrown.length) : '0',
                    opp: Array.isArray(opp.combinations_thrown) ? String(opp.combinations_thrown.length) : '0',
                },
            ];

            if (youStats.overall_avg_guard_distance !== undefined || oppStats.overall_avg_guard_distance !== undefined) {
                statsList.push({
                    label: 'Avg Guard Distance',
                    you: youStats.overall_avg_guard_distance !== undefined ? round(youStats.overall_avg_guard_distance, 2) : '-',
                    opp: oppStats.overall_avg_guard_distance !== undefined ? round(oppStats.overall_avg_guard_distance, 2) : '-',
                });
            }

            if (youStats.overall_avg_stance_width !== undefined || oppStats.overall_avg_stance_width !== undefined) {
                statsList.push({
                    label: 'Avg Stance Width',
                    you: youStats.overall_avg_stance_width !== undefined ? round(youStats.overall_avg_stance_width, 2) : '-',
                    opp: oppStats.overall_avg_stance_width !== undefined ? round(oppStats.overall_avg_stance_width, 2) : '-',
                });
            }

            if (youStats.stance_width_consistency_std !== undefined || oppStats.stance_width_consistency_std !== undefined) {
                statsList.push({
                    label: 'Stance Consistency (Std)',
                    you: youStats.stance_width_consistency_std !== undefined ? round(youStats.stance_width_consistency_std, 2) : '-',
                    opp: oppStats.stance_width_consistency_std !== undefined ? round(oppStats.stance_width_consistency_std, 2) : '-',
                });
            }

            if (youStats.proactive_head_movement_index !== undefined || oppStats.proactive_head_movement_index !== undefined) {
                statsList.push({
                    label: 'Head Mobility Index',
                    you: youStats.proactive_head_movement_index !== undefined ? round(youStats.proactive_head_movement_index, 2) : '-',
                    opp: oppStats.proactive_head_movement_index !== undefined ? round(oppStats.proactive_head_movement_index, 2) : '-',
                });
            }

            if (youStats.total_footwork_mobility_px !== undefined || oppStats.total_footwork_mobility_px !== undefined) {
                statsList.push({
                    label: 'Footwork Mobility (px)',
                    you: youStats.total_footwork_mobility_px !== undefined ? round(youStats.total_footwork_mobility_px, 0) : '-',
                    opp: oppStats.total_footwork_mobility_px !== undefined ? round(oppStats.total_footwork_mobility_px, 0) : '-',
                });
            }

            const youColors = you.appearance || {};
            const oppColors = opp.appearance || {};
            if (youColors.gloves || oppColors.gloves) {
                statsList.push({
                    label: 'Glove Color',
                    you: youColors.gloves || '-',
                    opp: oppColors.gloves || '-',
                });
            }
            if (youColors.trunks || oppColors.trunks) {
                statsList.push({
                    label: 'Trunks Color',
                    you: youColors.trunks || '-',
                    opp: oppColors.trunks || '-',
                });
            }

            return statsList;
        }

        // Fallback to old flat structure
        return Object.entries(session.jsonDump).map(([key, val]) => {
            let youVal = String(val);
            let oppVal = '-';

            if (val && typeof val === 'object') {
                const vObj = val as any;
                youVal = vObj.you !== undefined ? String(vObj.you) :
                    (vObj.fighter1 !== undefined ? String(vObj.fighter1) : '-');
                oppVal = vObj.opp !== undefined ? String(vObj.opp) :
                    (vObj.opponent !== undefined ? String(vObj.opponent) :
                        (vObj.fighter2 !== undefined ? String(vObj.fighter2) : '-'));
            }

            const label = key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
            return { label, you: youVal, opp: oppVal };
        });
    }, [session.jsonDump]);

    // ── Video player ────────────────────────────────────────
    const hasVideo = !!session.videoUri;
    const [isPlaying, setIsPlaying] = useState(false);
    const [playBtnOpacity] = useState(new Animated.Value(1));

    const player = useVideoPlayer(hasVideo ? session.videoUri : null, (p) => {
        p.loop = true;
        p.muted = false;
    });

    const animatePlayBtn = useCallback((toValue: number) => {
        Animated.timing(playBtnOpacity, {
            toValue,
            duration: 250,
            useNativeDriver: true,
        }).start();
    }, [playBtnOpacity]);

    const handleVideoTap = useCallback(() => {
        if (!player) return;
        if (isPlaying) {
            player.pause();
            setIsPlaying(false);
            animatePlayBtn(1);
        } else {
            player.play();
            setIsPlaying(true);
            animatePlayBtn(0);
        }
    }, [player, isPlaying, animatePlayBtn]);

    // ── Pull-to-refresh / scroll animations ─────────────────
    const { scrollY, spinValue, handleScroll } = usePullToRefreshMascot();

    const pullScale = scrollY.interpolate({
        inputRange: [-60, 0],
        outputRange: [1.05, 1],
        extrapolate: 'clamp',
    });

    const pullHintOpacity = scrollY.interpolate({
        inputRange: [0, SCROLL_THRESHOLD],
        outputRange: [1, 0],
        extrapolate: 'clamp',
    });



    const date = new Date(session.date);
    const dateStr = date.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    });

    const handleShare = async () => {
        try {
            await Share.share({
                message: `Check out my sparring session: "${session.title}" — I scored ${session.score}/100! 🥊`,
            });
        } catch (_) {
            // User cancelled or share failed
        }
    };

    const handleDelete = useCallback(() => {
        Alert.alert(
            'Delete Session',
            'Are you sure you want to delete this sparring session? This action cannot be undone.',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            setIsDeleting(true);
                            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                            await deleteSession(Number(session.id));
                            
                            // Success feedback
                            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                            
                            // Go back
                            navigation.goBack();
                        } catch (error: any) {
                            console.error('[SessionDetail] Delete error:', error);
                            Alert.alert('Error', error.message || 'Failed to delete this session.');
                        } finally {
                            setIsDeleting(false);
                        }
                    },
                },
            ]
        );
    }, [session.id, deleteSession, navigation]);

    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" />

            <PullToRefreshMascot scrollY={scrollY} spinValue={spinValue} topOffset={40} />

            <Animated.View style={[styles.elasticContainer]}>
                <Animated.ScrollView
                    style={styles.scroll}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    bounces={true}
                    onScroll={handleScroll}
                    scrollEventThrottle={16}
                >

                    {/* ── Hero Video ────────────────────────────────────────── */}
                    <Animated.View style={[styles.heroSection, { transform: [{ scale: pullScale }] }]}>
                        <TouchableWithoutFeedback onPress={handleVideoTap}>
                            <View style={styles.videoPlaceholder}>
                                {hasVideo ? (
                                    <VideoView
                                        player={player}
                                        style={styles.videoPlayer}
                                        contentFit="cover"
                                        nativeControls={false}
                                    />
                                ) : (
                                    <View style={styles.playIconWrapper}>
                                        <Play size={48} color={Colors.white} fill={Colors.white} />
                                    </View>
                                )}

                                {/* Play/Pause overlay button */}
                                <Animated.View
                                    style={[styles.videoPlayOverlay, { opacity: playBtnOpacity }]}
                                    pointerEvents="none"
                                >
                                    <View style={styles.playIconWrapper}>
                                        {isPlaying ? (
                                            <Pause size={48} color={Colors.white} fill={Colors.white} />
                                        ) : (
                                            <Play size={48} color={Colors.white} fill={Colors.white} />
                                        )}
                                    </View>
                                </Animated.View>

                                {/* SVG circle overlay */}
                                <Svg
                                    style={StyleSheet.absoluteFillObject}
                                    width={SCREEN_W}
                                    height={VIDEO_H}
                                    pointerEvents="none"
                                >
                                    {circle && (
                                        <Circle
                                            cx={circle.x}
                                            cy={circle.y}
                                            r={circle.radius}
                                            stroke={Colors.primary.default}
                                            strokeWidth={3}
                                            fill="rgba(255,0,0,0.12)"
                                            strokeDasharray="8 4"
                                        />
                                    )}
                                </Svg>
                            </View>
                        </TouchableWithoutFeedback>

                        {/* Floating navbar over video */}
                        <SafeAreaView style={styles.floatingNav}>
                            <View style={styles.floatingNavRow}>
                                <TouchableOpacity
                                    onPress={() => navigation.goBack()}
                                    style={styles.navBtn}
                                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                >
                                    <ChevronLeft size={26} color={Colors.white} />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={handleShare}
                                    style={styles.navBtn}
                                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                >
                                    <Share2 size={22} color={Colors.white} />
                                </TouchableOpacity>
                            </View>
                        </SafeAreaView>

                        {/* Gradient fade at bottom of video */}
                        <View style={styles.videoGradient} />
                    </Animated.View>

                    {/* ── Session Info Bar ──────────────────────────────────── */}
                    <View style={styles.infoBar}>
                        <View style={styles.infoContent}>
                            <View style={styles.infoLeft}>
                                <Text style={styles.sessionTitle} numberOfLines={1}>{session.title}</Text>
                                <Text style={styles.sessionDate}>{dateStr}</Text>
                            </View>
                            {analysisReady && <ScoreBadge score={session.score} size="md" />}
                        </View>

                        {/* Pull-up arrow hint */}
                        <Animated.View style={[styles.pullHint, { opacity: pullHintOpacity }]}>
                            <ChevronUp size={20} color={Colors.text.muted} />
                            <Text style={styles.pullHintText}>Swipe up for details</Text>
                        </Animated.View>
                    </View>

                    {/* ── Details (revealed on scroll) ─────────────────────── */}
                    <View style={styles.detailsSection}>
                        {/* Analysis CTA if not ready */}
                        {!analysisReady && (
                            <View style={styles.analysisCta}>
                                <View style={styles.analysisCtaInner}>
                                    <Brain size={28} color={Colors.secondary.default} />
                                    <Text style={styles.analysisCtaTitle}>AI Analysis Pending</Text>
                                    <Text style={styles.analysisCtaSub}>
                                        We're preparing your analysis. This normally takes a few seconds.
                                    </Text>
                                </View>
                            </View>
                        )}

                        {/* Analysis Result */}
                        {analysisReady && (
                            <>
                                {/* Full text analysis */}
                                <View style={styles.card}>
                                    <View style={styles.cardHeader}>
                                        <Brain size={18} color={Colors.secondary.default} />
                                        <Text style={styles.cardTitle}>AI Analysis</Text>
                                    </View>
                                    <Text style={styles.analysisText}>{session.analysisText}</Text>
                                </View>


                                {/* Statistics */}
                                {displayStats.length > 0 && (
                                    <View style={styles.card}>
                                        <View style={styles.cardHeader}>
                                            <BarChart2 size={18} color={Colors.secondary.default} />
                                            <Text style={styles.cardTitle}>Statistics</Text>
                                        </View>

                                        <View style={styles.statsHeader}>
                                            <Text style={[styles.statsHeaderText, { flex: 2 }]}></Text>
                                            <Text style={styles.statsHeaderText}>You</Text>
                                            <Text style={styles.statsHeaderText}>Opponent</Text>
                                        </View>

                                        <View style={styles.statsList}>
                                            {displayStats.map((stat, i) => (
                                                <View key={i} style={styles.statRow}>
                                                    <Text style={styles.statLabel}>{stat.label}</Text>
                                                    <Text style={styles.statValueYou}>{stat.you}</Text>
                                                    <Text style={styles.statValueOpp}>{stat.opp}</Text>
                                                </View>
                                            ))}
                                        </View>
                                    </View>
                                )}
                                {/* ── Score Card ─────────────────────────── */}
                                <View style={styles.scoreCard}>
                                    <View style={styles.scoreCardHeader}>
                                        <Award size={18} color={Colors.warning} />
                                        <Text style={styles.cardTitle}>Your Score</Text>
                                    </View>

                                    <View style={styles.scoreCardBody}>
                                        <ScoreBadge score={session.score} size="lg" />
                                        <View style={styles.scoreCardInfo}>
                                            <Text style={styles.scoreCardValue}>
                                                {session.score}
                                                <Text style={styles.scoreCardMax}> / 100</Text>
                                            </Text>
                                            <Text style={styles.scoreCardDesc}>
                                                {getScoreDescription(session.score)}
                                            </Text>
                                        </View>
                                    </View>

                                    <View style={styles.scoreBarTrack}>
                                        <View
                                            style={[
                                                styles.scoreBarFill,
                                                { width: `${Math.min(100, Math.max(0, session.score))}%` },
                                            ]}
                                        />
                                    </View>
                                </View>

                                {/* ── Improvement Tips Card ────────────── */}
                                {(() => {
                                    const tips = session.improvementTips;
                                    const hasTips = Array.isArray(tips) && tips.length > 0;

                                    return (
                                        <View style={styles.card}>
                                            <View style={styles.cardHeader}>
                                                <Target size={18} color={Colors.primary.default} />
                                                <Text style={styles.cardTitle}>Areas to Improve</Text>
                                            </View>
                                            {hasTips ? (
                                                <View style={styles.tipsList}>
                                                    {tips.map((tip, i) => (
                                                        <View key={i} style={styles.tipItem}>
                                                            <Text style={styles.tipCategory}>
                                                                {tip.title || `Tip ${i + 1}`}
                                                            </Text>
                                                            <Text style={styles.tipText}>
                                                                {tip.description || ''}
                                                            </Text>
                                                        </View>
                                                    ))}
                                                </View>
                                            ) : (
                                                <Text style={styles.analysisText}>
                                                    No improvement tips available for this session yet.
                                                </Text>
                                            )}
                                        </View>
                                    );
                                })()}
                            </>
                        )}

                        {/* Delete Button */}
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={handleDelete}
                            disabled={isDeleting}
                            activeOpacity={0.7}
                        >
                            {isDeleting ? (
                                <ActivityIndicator size="small" color={Colors.white} />
                            ) : (
                                <>
                                    <Trash2 size={16} color={Colors.primary.light} />
                                    <Text style={styles.deleteButtonText}>Delete Session</Text>
                                </>
                            )}
                        </TouchableOpacity>

                        <View style={{ height: 40 }} />
                    </View>
                </Animated.ScrollView>
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.dark.bg },
    elasticContainer: { flex: 1 },

    scroll: { flex: 1 },
    scrollContent: { flexGrow: 1, position: 'relative' },

    // Ghosts
    topGhostWrapper: {
        position: 'absolute',
        top: -60,
        left: 0,
        right: 0,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 5,
    },
    bottomGhostWrapper: {
        position: 'absolute',
        bottom: -90,
        left: 0,
        right: 0,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 5,
    },

    // ── Hero ──────────────────────────────────────────────────
    heroSection: {
        width: SCREEN_W,
        height: VIDEO_H,
        position: 'relative',
    },
    videoPlaceholder: {
        width: SCREEN_W,
        height: VIDEO_H,
        backgroundColor: '#0D0D0D',
        alignItems: 'center',
        justifyContent: 'center',
    },
    videoPlayer: {
        width: SCREEN_W,
        height: VIDEO_H,
    },
    videoPlayOverlay: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center',
        justifyContent: 'center',
    },
    playIconWrapper: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: 'rgba(255,255,255,0.12)',
        alignItems: 'center',
        justifyContent: 'center',
    },

    // Floating nav
    floatingNav: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
    },
    floatingNavRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    navBtn: {
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: 'rgba(0,0,0,0.45)',
        alignItems: 'center',
        justifyContent: 'center',
    },

    // Gradient at bottom of video
    videoGradient: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 80,
        backgroundColor: 'transparent',
        // Simulated gradient via shadow
        borderTopWidth: 0,
    },

    // ── Info Bar ──────────────────────────────────────────────
    infoBar: {
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 12,
        backgroundColor: Colors.dark.bg,
    },
    infoContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    infoLeft: {
        flex: 1,
        marginRight: 16,
    },
    sessionTitle: {
        color: Colors.text.primary,
        fontSize: 22,
        fontWeight: '700',
        marginBottom: 4,
    },
    sessionDate: {
        color: Colors.text.muted,
        fontSize: 13,
    },

    // Pull-up hint
    pullHint: {
        alignItems: 'center',
        marginTop: 14,
        gap: 2,
        opacity: 0.5,
    },
    pullHintText: {
        color: Colors.text.muted,
        fontSize: 11,
        letterSpacing: 0.5,
        textTransform: 'uppercase',
    },

    // ── Details ──────────────────────────────────────────────
    detailsSection: {
        backgroundColor: Colors.dark.bg,
    },

    // Analysis CTA
    analysisCta: {
        padding: 16,
    },
    analysisCtaInner: {
        backgroundColor: Colors.dark.card,
        borderRadius: 20,
        padding: 24,
        alignItems: 'center',
        gap: 8,
        borderWidth: 1,
        borderColor: Colors.secondary.dark,
    },
    analysisCtaTitle: {
        color: Colors.text.primary,
        fontSize: 18,
        fontWeight: '700',
        marginTop: 4,
    },
    analysisCtaSub: {
        color: Colors.text.secondary,
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 20,
    },

    // Cards
    card: {
        backgroundColor: Colors.dark.card,
        borderRadius: 20,
        padding: 20,
        margin: 16,
        marginBottom: 0,
        borderWidth: 1,
        borderColor: Colors.dark.border,
        gap: 14,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    cardTitle: {
        color: Colors.text.primary,
        fontSize: 16,
        fontWeight: '700',
    },
    analysisText: {
        color: Colors.text.secondary,
        fontSize: 14,
        lineHeight: 22,
    },

    // Bullets
    bulletList: {
        gap: 12,
    },
    bulletRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
    },
    bulletDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: Colors.primary.default,
        marginTop: 6,
        flexShrink: 0,
    },
    bulletText: {
        flex: 1,
        color: Colors.text.secondary,
        fontSize: 14,
        lineHeight: 21,
    },

    // Stats
    statsHeader: {
        flexDirection: 'row',
        paddingBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: Colors.dark.border,
        marginTop: 4,
    },
    statsHeaderText: {
        flex: 1,
        color: Colors.text.muted,
        fontSize: 12,
        fontWeight: '600',
        textTransform: 'uppercase',
    },
    statsList: {
        gap: 12,
        marginTop: 8,
    },
    statRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    statLabel: {
        flex: 2,
        color: Colors.text.primary,
        fontSize: 13,
        paddingRight: 8,
    },
    statValueYou: {
        flex: 1,
        color: Colors.primary.default,
        fontSize: 13,
        fontWeight: '600',
    },
    statValueOpp: {
        flex: 1,
        color: Colors.text.secondary,
        fontSize: 13,
        fontWeight: '500',
    },

    // Improvement Tips
    tipsList: {
        gap: 12,
    },
    tipItem: {
        backgroundColor: 'rgba(255,255,255,0.03)',
        borderRadius: 12,
        padding: 14,
        borderLeftWidth: 3,
        borderLeftColor: Colors.primary.default,
    },
    tipCategory: {
        color: Colors.text.primary,
        fontSize: 13,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: 4,
    },
    tipText: {
        color: Colors.text.secondary,
        fontSize: 14,
        lineHeight: 21,
    },

    // ── Score Card ─────────────────────────────────────────────
    scoreCard: {
        backgroundColor: Colors.dark.card,
        borderRadius: 20,
        padding: 20,
        margin: 16,
        marginBottom: 0,
        borderWidth: 1,
        borderColor: Colors.dark.border,
        gap: 16,
    },
    scoreCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    scoreCardBody: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    scoreCardInfo: {
        flex: 1,
    },
    scoreCardValue: {
        color: Colors.text.primary,
        fontSize: 28,
        fontWeight: '800',
    },
    scoreCardMax: {
        color: Colors.text.muted,
        fontSize: 16,
        fontWeight: '500',
    },
    scoreCardDesc: {
        color: Colors.text.secondary,
        fontSize: 14,
        marginTop: 2,
    },
    scoreBarTrack: {
        height: 6,
        borderRadius: 3,
        backgroundColor: 'rgba(255,255,255,0.08)',
        overflow: 'hidden',
    },
    scoreBarFill: {
        height: '100%',
        borderRadius: 3,
        backgroundColor: Colors.warning,
    },
    deleteButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255, 77, 77, 0.08)',
        borderColor: 'rgba(255, 77, 77, 0.25)',
        borderWidth: 1,
        borderRadius: 16,
        paddingVertical: 14,
        marginHorizontal: 16,
        marginTop: 24,
        marginBottom: 8,
        gap: 8,
    },
    deleteButtonText: {
        color: Colors.primary.light,
        fontSize: 15,
        fontWeight: '600',
        letterSpacing: 0.3,
    },
});

export default SessionDetailScreen;
