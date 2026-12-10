import { inject, injectable } from "inversify";
import { BioService } from "~/modules/bio/index";
import type { AuthorRepository } from "../application/author.repository";

@injectable()
export class BioAuthorRepository implements AuthorRepository {
	constructor(@inject(BioService) private readonly bios: BioService) {}

	async userIdForHandle(handle: string | undefined): Promise<string> {
		const { userId } = await this.bios.get(handle);

		return userId;
	}

	async requireBio(userId: string): Promise<void> {
		await this.bios.getByUser(userId);
	}
}
