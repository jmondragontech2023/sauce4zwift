import * as Common from './common.mjs';
import {
    buildRouteSteps,
    distanceOnRoute,
    getUpcomingSteps,
} from '/shared/course-guide.mjs';

Common.enableSentry();

Common.settingsStore.setDefault({
    accentColor: '#ff7a18',
    fontScale: 100,
    compact: false,
    showUpcoming: true,
    showControls: true,
    solidBackground: false,
    backgroundColor: '#101218',
    backgroundAlpha: 95,
    manualCourseId: null,
    manualRouteId: null,
});

const settings = Common.settingsStore.get();
const actionDetails = {
    left: {icon: 'turn_left', call: 'turnLeft'},
    right: {icon: 'turn_right', call: 'turnRight'},
    straight: {icon: 'straight', call: 'goStraight'},
    finish: {icon: 'sports_score'},
};

let worlds;
let routes;
let athleteState;
let detectedRouteId;
let activeRoute;
let routeSteps = [];
let routeLoadToken;
let gameConnected;


function formatDistance(meters) {
    if (!Number.isFinite(meters)) {
        return 'Waiting for location';
    }
    if (Common.imperialUnits) {
        const miles = meters / 1609.344;
        return miles < 0.1 ? `${Math.max(0, Math.round(meters * 3.28084))} ft` :
            `${Math.max(0, miles).toFixed(miles < 10 ? 1 : 0)} mi`;
    }
    return meters < 1000 ? `${Math.max(0, Math.round(meters))} m` :
        `${Math.max(0, meters / 1000).toFixed(meters < 10_000 ? 1 : 0)} km`;
}


function selectedRouteId() {
    return settings.manualRouteId || detectedRouteId;
}


function applyAppearance() {
    Common.setBackground(settings);
    const doc = document.documentElement;
    doc.style.setProperty('--guide-accent', settings.accentColor || '#ff7a18');
    doc.style.setProperty('--guide-font-scale', (settings.fontScale || 100) / 100);
    doc.classList.toggle('compact', !!settings.compact);
    doc.classList.toggle('hide-upcoming', settings.showUpcoming === false);
    doc.classList.toggle('hide-controls', settings.showControls === false);
}


function addOption(select, value, text, selected=false) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    option.selected = selected;
    select.append(option);
}


function populateCourses() {
    const select = document.querySelector('select[name="course"]');
    const courseId = settings.manualCourseId ||
        activeRoute?.courseId ||
        athleteState?.courseId ||
        worlds[0]?.courseId;
    select.replaceChildren();
    for (const world of worlds) {
        addOption(select, world.courseId, world.name, world.courseId === courseId);
    }
    populateRoutes(courseId);
}


function populateRoutes(courseId) {
    const select = document.querySelector('select[name="route"]');
    select.replaceChildren();
    addOption(select, '', 'Choose a route');
    for (const route of routes.filter(x => x.courseId === Number(courseId))
        .sort((a, b) => a.name.localeCompare(b.name))) {
        addOption(select, route.id, Common.stripHTML(route.name), route.id === selectedRouteId());
    }
}


async function loadActiveRoute() {
    const id = selectedRouteId();
    const token = routeLoadToken = {};
    if (!id) {
        activeRoute = null;
        routeSteps = [];
        render();
        return;
    }
    const route = await Common.getRoute(id);
    if (routeLoadToken !== token) {
        return;
    }
    activeRoute = route;
    routeSteps = route ? buildRouteSteps(route) : [];
    if (route && !settings.manualCourseId) {
        populateCourses();
    }
    render();
}


function stepMarkup(step, currentDistance) {
    const item = document.createElement('li');
    const details = actionDetails[step.action];
    const icon = document.createElement('ms');
    icon.textContent = details.icon;
    const label = document.createElement('span');
    label.textContent = step.label;
    const distance = document.createElement('strong');
    distance.textContent = formatDistance(step.distance - (currentDistance || 0));
    item.append(icon, label, distance);
    return item;
}


function render() {
    const guide = document.querySelector('.guide');
    const empty = document.querySelector('.empty-state');
    const manual = !!settings.manualRouteId;
    document.querySelector('#titlebar .mode').textContent = manual ? 'MANUAL' : 'AUTO';
    document.querySelector('.use-live').classList.toggle('disabled', !manual);
    guide.classList.toggle('available', !!activeRoute);
    empty.classList.toggle('hidden', !!activeRoute);
    if (!activeRoute) {
        return;
    }

    const world = worlds.find(x => x.courseId === activeRoute.courseId);
    const currentDistance = distanceOnRoute(activeRoute, athleteState);
    const finishDistance = routeSteps.at(-1)?.distance || activeRoute.distanceInMeters;
    const remaining = Number.isFinite(currentDistance) ? finishDistance - currentDistance : undefined;
    const progress = Number.isFinite(currentDistance) && finishDistance ?
        Math.max(0, Math.min(1, currentDistance / finishDistance)) :
        0;
    document.querySelector('.route-name').textContent = Common.stripHTML(activeRoute.name);
    document.querySelector('.world-name').textContent = world?.name || '';
    document.querySelector('.remaining').textContent = Number.isFinite(remaining) ?
        `${formatDistance(remaining)} left` :
        formatDistance();
    document.querySelector('.progress-bar').style.width = `${progress * 100}%`;

    const upcoming = getUpcomingSteps(routeSteps, currentDistance);
    const next = upcoming[0];
    const nextStep = document.querySelector('.next-step');
    nextStep.classList.toggle('hidden', !next);
    if (next) {
        const details = actionDetails[next.action];
        nextStep.dataset.action = next.action;
        nextStep.querySelector('.step-icon ms').textContent = details.icon;
        nextStep.querySelector('.step-label').textContent = next.label;
        nextStep.querySelector('.step-distance').textContent =
            Number.isFinite(currentDistance) ?
                `in ${formatDistance(next.distance - currentDistance)}` :
                'Route preview';
        const button = nextStep.querySelector('.action-button');
        button.classList.toggle('hidden', !details.call);
        button.classList.toggle('disabled', !gameConnected);
    }
    const list = document.querySelector('.upcoming ol');
    list.replaceChildren(...upcoming.slice(1).map(x => stepMarkup(x, currentDistance)));
    document.querySelector('.upcoming').classList.toggle('hidden', upcoming.length < 2);
}


async function runAction(action) {
    const details = actionDetails[action];
    if (!details?.call || !gameConnected) {
        return;
    }
    try {
        await Common.rpc[details.call]();
    } catch (error) {
        console.error(`Unable to run course guide action: ${action}`, error);
    }
}


async function onAthleteData(data) {
    if (!data?.state) {
        return;
    }
    athleteState = data.state;
    let routeId = athleteState.routeId;
    if (athleteState.eventSubgroupId) {
        const subgroup = await Common.getEventSubgroup(athleteState.eventSubgroupId);
        routeId = subgroup?.routeId || routeId;
    }
    if (routeId !== detectedRouteId) {
        detectedRouteId = routeId;
        if (!settings.manualRouteId) {
            await loadActiveRoute();
            populateCourses();
        }
    } else {
        render();
    }
}


function bindControls() {
    document.querySelector('select[name="course"]').addEventListener('change', ev => {
        const courseId = Number(ev.target.value);
        settings.manualCourseId = courseId;
        Common.settingsStore.set('manualCourseId', courseId);
        populateRoutes(courseId);
    });
    document.querySelector('select[name="route"]').addEventListener('change', async ev => {
        const routeId = Number(ev.target.value) || null;
        settings.manualRouteId = routeId;
        Common.settingsStore.set('manualRouteId', routeId);
        await loadActiveRoute();
    });
    document.querySelector('.use-live').addEventListener('click', async () => {
        if (!settings.manualRouteId) {
            return;
        }
        settings.manualCourseId = settings.manualRouteId = null;
        Common.settingsStore.set(null, {manualCourseId: null, manualRouteId: null});
        await loadActiveRoute();
        populateCourses();
    });
    document.querySelector('.action-button').addEventListener('click', ev => {
        runAction(ev.target.closest('.next-step').dataset.action);
    });
    document.querySelector('.direction-controls').addEventListener('click', ev => {
        const button = ev.target.closest('[data-action]');
        if (button) {
            runAction(button.dataset.action);
        }
    });
}


export async function main() {
    Common.initInteractionListeners();
    applyAppearance();
    [worlds, routes] = await Promise.all([
        Common.getWorldList(),
        Common.getRouteList(),
    ]);
    bindControls();
    const status = await Common.rpc.getGameConnectionStatus();
    gameConnected = !!status?.connected;
    document.documentElement.classList.toggle('game-connected', gameConnected);
    Common.subscribe('status', value => {
        gameConnected = !!value.connected;
        document.documentElement.classList.toggle('game-connected', gameConnected);
        render();
    }, {source: 'gameConnection', persistent: true});
    Common.subscribe('athlete/self', onAthleteData);
    Common.settingsStore.addEventListener('set', ev => {
        if (ev.data.remote) {
            applyAppearance();
            if (['manualCourseId', 'manualRouteId'].includes(ev.data.key)) {
                loadActiveRoute();
                populateCourses();
            }
        }
    });
    const athleteData = await Common.rpc.getAthleteData('self');
    if (athleteData) {
        await onAthleteData(athleteData);
    }
    populateCourses();
    if (!activeRoute) {
        await loadActiveRoute();
    }
    render();
}


export async function settingsMain() {
    Common.initInteractionListeners();
    await Common.initSettingsForm('form')();
}
