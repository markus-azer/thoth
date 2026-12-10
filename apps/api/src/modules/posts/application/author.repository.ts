export const AuthorRepository = Symbol("AuthorRepository");

// Both throw NotFound(BIO_NOT_FOUND) when there is no bio.
export interface AuthorRepository {
	userIdForHandle(handle: string | undefined): Promise<string>;

	requireBio(userId: string): Promise<void>;
}
