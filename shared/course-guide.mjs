const straightThreshold = Math.PI / 10;


function orientedPoints(section) {
    const points = section.roadCurvePath?.nodes?.map(x => x.end).filter(Boolean) || [];
    return section.reverse ? points.toReversed() : points;
}


function distinctVector(points, fromEnd) {
    if (points.length < 2) {
        return;
    }
    const anchor = points[fromEnd ? points.length - 1 : 0];
    for (let i = 1; i < points.length; i++) {
        const point = points[fromEnd ? points.length - 1 - i : i];
        const vector = fromEnd ?
            [anchor[0] - point[0], anchor[1] - point[1]] :
            [point[0] - anchor[0], point[1] - anchor[1]];
        if (Math.hypot(...vector) > 1e-6) {
            return vector;
        }
    }
}


export function classifyTransition(fromSection, toSection) {
    const incoming = distinctVector(orientedPoints(fromSection), true);
    const outgoing = distinctVector(orientedPoints(toSection), false);
    if (!incoming || !outgoing) {
        return 'straight';
    }
    const cross = incoming[0] * outgoing[1] - incoming[1] * outgoing[0];
    const dot = incoming[0] * outgoing[0] + incoming[1] * outgoing[1];
    const angle = Math.atan2(cross, dot);
    if (angle > straightThreshold) {
        return 'left';
    } else if (angle < -straightThreshold) {
        return 'right';
    }
    return 'straight';
}


export function sectionStartDistance(route, section) {
    return section.leadin ?
        section.blockOffsetDistance :
        route.meta.leadinDistance + section.blockOffsetDistance;
}


export function buildRouteSteps(route) {
    const sections = route.sections?.filter(x => !x.weld) || [];
    const steps = [];
    for (let i = 1; i < sections.length; i++) {
        const from = sections[i - 1];
        const to = sections[i];
        if (from.leadin !== to.leadin || from.roadId !== to.roadId ||
            !!from.reverse !== !!to.reverse) {
            const action = classifyTransition(from, to);
            steps.push({
                action,
                distance: sectionStartDistance(route, to),
                label: {
                    left: 'Turn left',
                    right: 'Turn right',
                    straight: 'Continue straight',
                }[action],
            });
        }
    }
    steps.push({
        action: 'finish',
        distance: route.meta.leadinDistance + route.meta.lapDistance,
        label: 'Route complete',
    });
    return steps.filter((step, i) => !i || step.distance - steps[i - 1].distance > 2);
}


export function distanceOnRoute(route, state) {
    if (!route || !state || route.courseId !== state.courseId) {
        return;
    }
    if (state.routeId === route.id && Number.isFinite(state.routeDistance)) {
        return state.routeDistance;
    }
    const roadPercent = (state.roadTime - 5000) / 1e6;
    let candidates = route.sections?.filter(section =>
        !section.weld &&
        section.roadId === state.roadId &&
        !!section.reverse === !!state.reverse &&
        roadPercent - section.start > -2e-3 &&
        section.end - roadPercent > -2e-3);
    if (!candidates?.length) {
        return;
    }
    if (state.routeCheckpointIndex && route.meta.checkpointSectionMap) {
        const checkpointSection = route.meta.checkpointSectionMap.get(state.routeCheckpointIndex);
        if (candidates.includes(checkpointSection)) {
            candidates = [checkpointSection];
        }
    }
    const section = candidates[0];
    const sectionDistance = section.roadCurvePath.distanceAtRoadPercent(roadPercent) / 100;
    const offset = section.reverse ? section.distance - sectionDistance : sectionDistance;
    return sectionStartDistance(route, section) + offset;
}


export function getUpcomingSteps(steps, distance, limit=4) {
    if (!Number.isFinite(distance)) {
        return steps.slice(0, limit);
    }
    return steps.filter(x => x.distance >= distance - 5).slice(0, limit);
}
