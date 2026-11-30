import { hasPlausibleSpeed, type ActivityType, type IActivity } from "../../../models/activities.ts";
import type { ActivitySaveOutcome, IActivityRepo } from "../../repositories/repos/activity_repo.ts";

export class ImplausibleActivityError extends Error {
  constructor() {
    super("The average speed is not possible for this activity");
  }
}

export class SaveActivityUseCase {
  constructor(private readonly repository: IActivityRepo) {}

  async execute(type: ActivityType, activity: IActivity): Promise<ActivitySaveOutcome> {
    if (!hasPlausibleSpeed(type, activity)) throw new ImplausibleActivityError();
    return this.repository.save(type, activity);
  }
}

/** Repetir el borrado no es un error: la app puede reintentarlo. */
export class DeleteActivityUseCase {
  constructor(private readonly repository: IActivityRepo) {}

  execute(type: ActivityType, activityID: string, userUUID: string): Promise<void> {
    return this.repository.delete(type, activityID, userUUID);
  }
}
