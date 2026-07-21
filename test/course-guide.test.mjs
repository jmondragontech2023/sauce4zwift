import {test, suite} from 'node:test';
import assert from 'node:assert';
import {
    buildRouteSteps,
    classifyTransition,
    distanceOnRoute,
    getUpcomingSteps,
} from '../shared/course-guide.mjs';


function section(points, options={}) {
    return {
        roadId: 1,
        reverse: false,
        leadin: false,
        start: 0,
        end: 1,
        distance: 100,
        blockOffsetDistance: 0,
        roadCurvePath: {
            nodes: points.map(end => ({end})),
            distanceAtRoadPercent: percent => percent * 10_000,
        },
        ...options,
    };
}


suite('course guide', () => {
    test('classifies route geometry transitions', () => {
        const from = section([[0, 0], [1, 0]]);
        assert.strictEqual(classifyTransition(from, section([[1, 0], [2, 0]])), 'straight');
        assert.strictEqual(classifyTransition(from, section([[1, 0], [1, 1]])), 'left');
        assert.strictEqual(classifyTransition(from, section([[1, 0], [1, -1]])), 'right');
    });

    test('builds upcoming maneuvers and finish', () => {
        const route = {
            meta: {leadinDistance: 50, lapDistance: 200},
            sections: [
                section([[0, 0], [1, 0]], {roadId: 1, leadin: true}),
                section([[1, 0], [1, 1]], {roadId: 2, blockOffsetDistance: 0}),
                section([[1, 1], [2, 1]], {roadId: 3, blockOffsetDistance: 100}),
            ],
        };
        const steps = buildRouteSteps(route);
        assert.deepStrictEqual(steps.map(x => [x.action, x.distance]), [
            ['left', 50],
            ['right', 150],
            ['finish', 250],
        ]);
        assert.deepStrictEqual(getUpcomingSteps(steps, 56, 2), steps.slice(1, 3));
    });

    test('uses live route distance and locates manually selected routes', () => {
        const activeRoute = {id: 12, courseId: 1};
        assert.strictEqual(distanceOnRoute(activeRoute, {
            routeId: 12,
            courseId: 1,
            routeDistance: 1234,
        }), 1234);

        const routeSection = section([[0, 0], [1, 0]], {roadId: 8, blockOffsetDistance: 300});
        const manualRoute = {
            id: 99,
            courseId: 1,
            meta: {leadinDistance: 50},
            sections: [routeSection],
        };
        assert.strictEqual(distanceOnRoute(manualRoute, {
            courseId: 1,
            roadId: 8,
            reverse: false,
            roadTime: 505_000,
        }), 400);
    });
});
