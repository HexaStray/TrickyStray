/* Browsers give us one thread. A "new thread" simply runs to the end on the spot. */
#ifndef ONE_THREAD_H
#define ONE_THREAD_H
#include <time.h>
typedef int pthread_t, pthread_mutex_t, pthread_cond_t, pthread_attr_t, pthread_mutexattr_t, pthread_condattr_t;
#define PTHREAD_MUTEX_INITIALIZER 0
#define PTHREAD_COND_INITIALIZER 0
static inline int pthread_create(pthread_t *t, const void *a, void *(*f)(void *), void *x) { (void)t; (void)a; f(x); return 0; }
#define pthread_join(t, r) ((void)(t), 0)
#define pthread_detach(t) ((void)(t), 0)
#define pthread_mutex_init(m, a) ((void)(m), 0)
#define pthread_mutex_destroy(m) ((void)(m), 0)
#define pthread_mutex_lock(m) ((void)(m), 0)
#define pthread_mutex_unlock(m) ((void)(m), 0)
#define pthread_cond_init(c, a) ((void)(c), 0)
#define pthread_cond_destroy(c) ((void)(c), 0)
#define pthread_cond_wait(c, m) ((void)(c), (void)(m), 0)
#define pthread_cond_signal(c) ((void)(c), 0)
#define pthread_cond_broadcast(c) ((void)(c), 0)
#endif
