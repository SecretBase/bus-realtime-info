import { api } from '$lib/api/api';
import { pickLocalizedText } from '$lib/utils/localized';
import type { LrtStation } from './lrt-data';

const lrt = api.create({
	baseURL: 'https://rt.data.gov.hk/v1/transport/mtr/lrt'
});

export type LrtTrain = {
	route_no: string;
	dest_ch: string;
	dest_en: string;
	time_ch: string;
	time_en: string;
	train_length?: number;
	special?: number;
};

export type LrtPlatform = {
	platform_id: number;
	route_list?: LrtTrain[];
};

export type LrtSchedule = {
	status: number | string;
	platform_list?: LrtPlatform[];
	system_time?: string;
};

export const getLrtScheduleQueryKey = (stationId: string) => [
	'lrt-schedule',
	stationId
];

export const getLrtStationsQueryKey = () => ['lrt-stations'] as const;

export const getLrtSchedule = async (stationId: string) => {
	const response = await lrt.get<LrtSchedule>('/getSchedule', {
		params: { station_id: stationId, with_special: 1 }
	});
	return response.data;
};

export async function getLrtStations(): Promise<LrtStation[]> {
	const response = await fetch('/lrt-stations.json');
	if (!response.ok) {
		throw new Error('Unable to load Light Rail stations');
	}
	return response.json();
}

export function isLrtScheduleOk(schedule: LrtSchedule | undefined) {
	return schedule != null && String(schedule.status) === '1';
}

export function lrtTrainDest(train: LrtTrain) {
	return pickLocalizedText(train.dest_ch, train.dest_en);
}

export function lrtTrainTime(train: LrtTrain) {
	return pickLocalizedText(train.time_ch, train.time_en);
}
